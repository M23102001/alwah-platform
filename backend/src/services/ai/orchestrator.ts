import { chatCompletion } from './adapters';
import { analyzeTask, type TaskProfile } from './classify';
import { isBreakerBlocking, loadBreakers, recordBreakerFailure, recordBreakerSuccess } from './circuit';
import { estimateCost, listModelViews, type ModelRow, type ModelView } from './models';
import { readSecret, providerConfigFromRow, type ProviderRow } from './providers';
import { DEFAULT_POLICY, rankCandidates, resolveTaskOverride, type Candidate, type RoutingMode, type RoutingPolicy } from './router';
import { AppError } from '../../utils/response';
import { isFailoverWorthy, ProviderError, type ChatResult, type LlmMessage, type LlmToolDeclaration } from './types';
import { logUsage } from './usage';

export interface AiEnv {
  DB: D1Database;
  AI_SECRET_KEY?: string;
  JWT_SECRET?: string;
}

/* ---------------------------------------------------------------- policy */

export async function loadPolicy(db: D1Database, userId?: number): Promise<RoutingPolicy & { id: number }> {
  const row = userId
    ? await db
        .prepare('SELECT * FROM ai_routing_policies WHERE scope = ? AND user_id = ?')
        .bind('user', userId)
        .first<Record<string, unknown>>()
    : null;
  const global = await db
    .prepare(`SELECT * FROM ai_routing_policies WHERE scope = 'global' AND user_id IS NULL`)
    .first<Record<string, unknown>>();
  const source = row ?? global;
  if (!source) return { ...DEFAULT_POLICY, id: 0 };

  const parseArray = (value: unknown): number[] => {
    try {
      const parsed = JSON.parse(String(value ?? '[]')) as unknown;
      return Array.isArray(parsed) ? parsed.map(Number).filter((n) => Number.isFinite(n)) : [];
    } catch {
      return [];
    }
  };
  const parseTaskModels = (value: unknown): Record<string, string> => {
    try {
      const parsed = JSON.parse(String(value ?? '{}')) as Record<string, string>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  };

  return {
    id: Number(source.id ?? 0),
    mode: (String(source.mode ?? 'auto') as RoutingMode) ?? 'auto',
    primaryProviderId: source.primary_provider_id ? Number(source.primary_provider_id) : null,
    primaryModel: (source.primary_model as string | null) ?? null,
    secondaryProviderId: source.secondary_provider_id ? Number(source.secondary_provider_id) : null,
    secondaryModel: (source.secondary_model as string | null) ?? null,
    allowedProviderIds: parseArray(source.allowed_provider_ids),
    disallowedProviderIds: parseArray(source.disallowed_provider_ids),
    taskModels: parseTaskModels(source.task_models_json),
    failoverEnabled: Number(source.failover_enabled ?? 1) === 1,
    maxRetries: Number(source.max_retries ?? 2),
    maxSwitches: Number(source.max_switches ?? 2),
    retryDelayMs: Number(source.retry_delay_ms ?? 800),
    timeoutMs: Number(source.timeout_ms ?? 45_000),
    maxCostPerRequest: source.max_cost_per_request === null || source.max_cost_per_request === undefined ? null : Number(source.max_cost_per_request),
    monthlyBudget: source.monthly_budget === null || source.monthly_budget === undefined ? null : Number(source.monthly_budget),
    preferLatency: Number(source.prefer_latency ?? 0) === 1,
  };
}

export interface PolicyPatch {
  mode?: RoutingMode;
  primaryProviderId?: number | null;
  primaryModel?: string | null;
  secondaryProviderId?: number | null;
  secondaryModel?: string | null;
  allowedProviderIds?: number[];
  disallowedProviderIds?: number[];
  taskModels?: Record<string, string>;
  failoverEnabled?: boolean;
  maxRetries?: number;
  maxSwitches?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
  maxCostPerRequest?: number | null;
  monthlyBudget?: number | null;
  preferLatency?: boolean;
}

export async function savePolicy(db: D1Database, patch: PolicyPatch, scope: 'global' | 'user' = 'global', userId?: number): Promise<RoutingPolicy & { id: number }> {
  const current = await loadPolicy(db, scope === 'user' ? userId : undefined);
  const next = { ...current, ...patch };
  const existing = await db
    .prepare(
      scope === 'user'
        ? 'SELECT id FROM ai_routing_policies WHERE scope = ? AND user_id = ?'
        : `SELECT id FROM ai_routing_policies WHERE scope = 'global' AND user_id IS NULL`
    )
    .bind(...(scope === 'user' ? ['user', userId] : []))
    .first<{ id: number }>();

  const values = [
    next.mode,
    next.primaryProviderId,
    next.primaryModel,
    next.secondaryProviderId,
    next.secondaryModel,
    JSON.stringify(next.allowedProviderIds ?? []),
    JSON.stringify(next.disallowedProviderIds ?? []),
    JSON.stringify(next.taskModels ?? {}),
    next.failoverEnabled ? 1 : 0,
    next.maxRetries,
    next.maxSwitches,
    next.retryDelayMs,
    next.timeoutMs,
    next.maxCostPerRequest,
    next.monthlyBudget,
    next.preferLatency ? 1 : 0,
  ];

  if (existing?.id) {
    await db
      .prepare(
        `UPDATE ai_routing_policies SET mode = ?, primary_provider_id = ?, primary_model = ?, secondary_provider_id = ?,
           secondary_model = ?, allowed_provider_ids = ?, disallowed_provider_ids = ?, task_models_json = ?,
           failover_enabled = ?, max_retries = ?, max_switches = ?, retry_delay_ms = ?, timeout_ms = ?,
           max_cost_per_request = ?, monthly_budget = ?, prefer_latency = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      )
      .bind(...values, existing.id)
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO ai_routing_policies (scope, user_id, mode, primary_provider_id, primary_model, secondary_provider_id,
           secondary_model, allowed_provider_ids, disallowed_provider_ids, task_models_json, failover_enabled,
           max_retries, max_switches, retry_delay_ms, timeout_ms, max_cost_per_request, monthly_budget, prefer_latency)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(scope, scope === 'user' ? userId ?? null : null, ...values)
      .run();
  }
  return loadPolicy(db, scope === 'user' ? userId : undefined);
}


async function providerStatusMap(db: D1Database): Promise<Map<number, string>> {
  const rows = await db.prepare('SELECT id, status FROM ai_providers').all<{ id: number; status: string }>();
  const map = new Map<number, string>();
  for (const row of rows.results ?? []) map.set(row.id, row.status);
  return map;
}

function excludeBrokenProviders(models: ModelView[], statuses: Map<number, string>): ModelView[] {
  return models.filter((model) => {
    const status = statuses.get(model.providerId);
    return status !== 'disabled' && status !== 'auth_failed';
  });
}

/* ---------------------------------------------------------------- preview */

export interface RoutingPreview {
  profile: TaskProfile;
  mode: RoutingMode;
  candidates: Array<{
    providerId: number;
    providerName: string;
    modelId: string;
    displayName: string;
    score: number;
    reasons: string[];
    priceStatus: string;
    contextWindow: number | null;
  }>;
  blockedProviders: Array<{ providerId: number; state: string; failures: number }>;
}

export async function previewRouting(
  env: AiEnv,
  input: { message: string; hasImages?: boolean; hasFiles?: boolean; mode?: RoutingMode; userId?: number }
): Promise<RoutingPreview> {
  const policy = await loadPolicy(env.DB, input.userId);
  const effectivePolicy: RoutingPolicy = { ...policy, mode: input.mode ?? policy.mode };
  const statuses = await providerStatusMap(env.DB);
  const models = excludeBrokenProviders(await listModelViews(env.DB, { enabledOnly: true, limit: 1000 }), statuses);
  const profile = analyzeTask({
    message: input.message,
    hasImages: input.hasImages,
    hasFiles: input.hasFiles,
    forcedTask: undefined,
  });
  const providerIds = [...new Set(models.map((model) => model.providerId))];
  const breakers = await loadBreakers(env.DB, providerIds);
  const health = new Map<number, { state: string; consecutiveFailures: number }>();
  const blocked: RoutingPreview['blockedProviders'] = [];
  for (const [providerId, state] of breakers) {
    health.set(providerId, { state: state.state, consecutiveFailures: state.consecutiveFailures });
    if (isBreakerBlocking(state)) blocked.push({ providerId, state: state.state, failures: state.consecutiveFailures });
  }

  const ranked = rankCandidates({ models, profile, policy: effectivePolicy, providerHealth: health });
  return {
    profile,
    mode: effectivePolicy.mode,
    candidates: ranked.slice(0, 10).map((candidate) => ({
      providerId: candidate.model.providerId,
      providerName: candidate.model.providerName,
      modelId: candidate.model.modelId,
      displayName: candidate.model.displayName,
      score: candidate.score,
      reasons: candidate.reasons,
      priceStatus: candidate.model.priceStatus,
      contextWindow: candidate.model.contextWindow,
    })),
    blockedProviders: blocked,
  };
}

/* -------------------------------------------------------------- execution */

export interface ExecuteRequest {
  message: string;
  messages: LlmMessage[];
  system?: string;
  tools?: LlmToolDeclaration[];
  temperature?: number;
  maxTokens?: number;
  mode?: RoutingMode;
  manual?: { providerId: number; modelId: string };
  hasImages?: boolean;
  hasFiles?: boolean;
  userId?: number;
  conversationId?: string;
  allowPaidFallback?: boolean;
}

export interface TraceEntry {
  attempt: number;
  providerId: number;
  providerName: string;
  modelId: string;
  status: 'ok' | 'failed' | 'skipped';
  failureType?: string;
  message?: string;
  latencyMs: number;
  switched: boolean;
}

export interface ExecuteResult {
  text: string;
  toolCalls: ChatResult['toolCalls'];
  usage: ChatResult['usage'];
  providerId: number;
  providerName: string;
  modelId: string;
  taskType: string;
  mode: string;
  attempts: number;
  failovers: number;
  latencyMs: number;
  costEstimate: number | null;
  trace: TraceEntry[];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.min(ms, 3000)));
}

/**
 * Runs one request through the ranked candidates. Context is never rewritten between attempts:
 * the same messages and tool results are replayed to the next model.
 */
export async function executeWithFailover(env: AiEnv, request: ExecuteRequest): Promise<ExecuteResult> {
  const policy = await loadPolicy(env.DB, request.userId);
  const mode: RoutingMode = request.mode ?? policy.mode;
  const effectivePolicy: RoutingPolicy = {
    ...policy,
    mode,
    maxRetries: Math.max(0, Math.min(policy.maxRetries, 3)),
    maxSwitches: Math.max(0, Math.min(policy.maxSwitches, 4)),
  };

  const statuses = await providerStatusMap(env.DB);
  const models = excludeBrokenProviders(await listModelViews(env.DB, { enabledOnly: true, limit: 1000 }), statuses);
  if (models.length === 0) {
    throw new AppError('لا يوجد أي نموذج مفعّل — أضف خدمة ونماذج من لوحة إدارة الذكاء الاصطناعي', 409, 'NO_MODEL_AVAILABLE');
  }

  const profile = analyzeTask({ message: request.message, hasImages: request.hasImages, hasFiles: request.hasFiles });
  const override = resolveTaskOverride(models, effectivePolicy, profile);
  const manual = request.manual ?? (override ? { providerId: override.providerId, modelId: override.modelId } : undefined);

  const providerIds = [...new Set(models.map((model) => model.providerId))];
  const breakers = await loadBreakers(env.DB, providerIds);
  const health = new Map<number, { state: string; consecutiveFailures: number }>();
  for (const [providerId, state] of breakers) {
    health.set(providerId, { state: state.state, consecutiveFailures: state.consecutiveFailures });
  }

  let candidates: Candidate[] = rankCandidates({
    models,
    profile,
    policy: effectivePolicy,
    providerHealth: health,
    manual: manual ?? undefined,
  });

  if (candidates.length === 0 && mode === 'free' && request.allowPaidFallback) {
    candidates = rankCandidates({ models, profile, policy: { ...effectivePolicy, mode: 'economy' }, providerHealth: health });
  }
  if (candidates.length === 0) {
    throw new AppError(
      mode === 'free'
        ? 'لا يوجد نموذج مجاني مؤهل لهذا الطلب — فعّل نموذجًا مجانيًا أو اسمح بالانتقال لنموذج مدفوع'
        : 'لا يوجد نموذج مناسب لهذا الطلب (القدرات أو الفلاتر تمنع كل النماذج)',
      409,
      'NO_CANDIDATE'
    );
  }

  const providerRows = new Map<number, ProviderRow>();
  const providerKeys = new Map<number, string>();
  const loadProvider = async (providerId: number): Promise<{ row: ProviderRow; apiKey: string } | null> => {
    if (!providerRows.has(providerId)) {
      const row = await env.DB.prepare('SELECT * FROM ai_providers WHERE id = ?').bind(providerId).first<ProviderRow>();
      if (!row) return null;
      providerRows.set(providerId, row);
      providerKeys.set(providerId, (await readSecret(env, providerId)) ?? '');
    }
    const row = providerRows.get(providerId);
    if (!row) return null;
    return { row, apiKey: providerKeys.get(providerId) ?? '' };
  };

  const trace: TraceEntry[] = [];
  const startedAll = Date.now();
  const maxAttempts = 1 + effectivePolicy.maxRetries + effectivePolicy.maxSwitches;
  const failedProviders = new Set<number>();
  let switches = 0;
  let lastError: ProviderError | null = null;
  let attempt = 0;
  let index = 0;

  while (attempt < maxAttempts && index < candidates.length) {
    const candidate = candidates[index];
    index += 1;
    if (!candidate) break;
    const model: ModelView = candidate.model;

    // One broken provider must not burn every retry: move to the next provider first.
    if (failedProviders.has(model.providerId)) {
      trace.push({
        attempt: attempt + 1,
        providerId: model.providerId,
        providerName: model.providerName,
        modelId: model.modelId,
        status: 'skipped',
        failureType: 'provider_already_failed',
        message: 'تخطي نموذج من خدمة فشلت في هذه المحاولة',
        latencyMs: 0,
        switched: false,
      });
      continue;
    }
    attempt += 1;

    if (isBreakerBlocking(breakers.get(model.providerId))) {
      trace.push({
        attempt,
        providerId: model.providerId,
        providerName: model.providerName,
        modelId: model.modelId,
        status: 'skipped',
        failureType: 'circuit_open',
        message: 'الخدمة موقوفة مؤقتًا بعد أخطاء متكررة',
        latencyMs: 0,
        switched: false,
      });
      continue;
    }

    const provider = await loadProvider(model.providerId);
    if (!provider) continue;
    if (provider.row.status === 'disabled') continue;

    const config = providerConfigFromRow(provider.row, provider.apiKey);
    const started = Date.now();
    try {
      const result = await chatCompletion(config, {
        model: model.modelId,
        system: request.system,
        messages: request.messages,
        tools: request.tools,
        temperature: request.temperature,
        maxTokens: request.maxTokens,
        timeoutMs: effectivePolicy.timeoutMs,
      });
      const latencyMs = Date.now() - started;
      await recordBreakerSuccess(env.DB, model.providerId);

      const modelRow = (await env.DB.prepare('SELECT pricing_input, pricing_output, pricing_unit FROM ai_models WHERE id = ?')
        .bind(model.id)
        .first<Pick<ModelRow, 'pricing_input' | 'pricing_output' | 'pricing_unit'>>()) ?? {
        pricing_input: null,
        pricing_output: null,
        pricing_unit: 'per_1m_tokens',
      };
      const cost = estimateCost(modelRow, result.usage);

      trace.push({
        attempt,
        providerId: model.providerId,
        providerName: model.providerName,
        modelId: model.modelId,
        status: 'ok',
        latencyMs,
        switched: switches > 0,
      });

      await logUsage(env.DB, {
        userId: request.userId,
        conversationId: request.conversationId,
        providerId: model.providerId,
        modelId: model.modelId,
        taskType: profile.taskType,
        mode,
        promptTokens: result.usage.promptTokens,
        completionTokens: result.usage.completionTokens,
        totalTokens: result.usage.totalTokens,
        costEstimate: cost,
        latencyMs,
        status: 'ok',
        failoverCount: switches,
      });

      return {
        text: result.text,
        toolCalls: result.toolCalls,
        usage: result.usage,
        providerId: model.providerId,
        providerName: model.providerName,
        modelId: model.modelId,
        taskType: profile.taskType,
        mode,
        attempts: attempt,
        failovers: switches,
        latencyMs: Date.now() - startedAll,
        costEstimate: cost,
        trace,
      };
    } catch (err) {
      const failure = err instanceof ProviderError ? err : new ProviderError('unknown', err instanceof Error ? err.message : String(err));
      lastError = failure;
      const latencyMs = Date.now() - started;

      trace.push({
        attempt,
        providerId: model.providerId,
        providerName: model.providerName,
        modelId: model.modelId,
        status: 'failed',
        failureType: failure.type,
        message: failure.message.slice(0, 200),
        latencyMs,
        switched: isFailoverWorthy(failure.type),
      });

      const breaker = await recordBreakerFailure(env.DB, model.providerId, failure.type, failure.message);
      breakers.set(model.providerId, breaker);

      if (failure.type === 'auth') {
        await env.DB.prepare(`UPDATE ai_providers SET status = 'auth_failed', updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
          .bind(model.providerId)
          .run();
      }

      await logUsage(env.DB, {
        userId: request.userId,
        conversationId: request.conversationId,
        providerId: model.providerId,
        modelId: model.modelId,
        taskType: profile.taskType,
        mode,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        latencyMs,
        status: 'failed',
        failoverCount: switches,
        errorCode: failure.type,
      });

      if (!effectivePolicy.failoverEnabled || !isFailoverWorthy(failure.type)) {
        throw new AppError(
          failure.type === 'auth'
            ? 'مفتاح الخدمة غير صحيح — تم إيقاف التحويل التلقائي حتى تصحيح المفتاح'
            : failure.message,
          failure.type === 'auth' ? 401 : 502,
          `PROVIDER_${failure.type.toUpperCase()}`
        );
      }

      failedProviders.add(model.providerId);
      const next = candidates.slice(index).find((item) => !failedProviders.has(item.model.providerId));
      if (!next) break;
      switches += 1;
      await env.DB.prepare(
        `INSERT INTO ai_failover_logs (conversation_id, user_id, attempt, from_provider_id, from_model,
           to_provider_id, to_model, failure_type, reason)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          request.conversationId ?? null,
          request.userId ?? null,
          attempt,
          model.providerId,
          model.modelId,
          next.model.providerId,
          next.model.modelId,
          failure.type,
          failure.message.slice(0, 300)
        )
        .run();

      const delay = failure.retryAfterMs ?? effectivePolicy.retryDelayMs * Math.pow(2, Math.min(attempt - 1, 3));
      await sleep(delay);
    }
  }

  throw new AppError(
    lastError ? `تعذّر إكمال الطلب بعد ${trace.length} محاولة: ${lastError.message}` : 'تعذّر إكمال الطلب',
    502,
    'ALL_PROVIDERS_FAILED'
  );
}
