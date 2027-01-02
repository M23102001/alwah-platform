import { chatCompletion, classifyPricing, listModels, resolveEndpoint } from './adapters';
import { providerConfigFromRow, readSecret, type ProviderRow } from './providers';
import { AppError } from '../../utils/response';
import { ProviderError, type ChatResult, type DiscoveredModel, type ModelPriceStatus, type ModelStatus } from './types';

export interface ModelRow {
  id: number;
  provider_id: number;
  model_id: string;
  display_name: string | null;
  description: string | null;
  context_window: number | null;
  max_output_tokens: number | null;
  capabilities_json: string;
  pricing_input: number | null;
  pricing_output: number | null;
  pricing_cached: number | null;
  currency: string;
  pricing_unit: string;
  pricing_source: string;
  price_status: string;
  pricing_updated_at: string | null;
  status: string;
  is_enabled: number;
  is_favorite: number;
  is_default: number;
  last_tested_at: string | null;
  last_test_ok: number | null;
  last_test_error: string | null;
  last_latency_ms: number | null;
  success_count: number;
  failure_count: number;
  raw_json: string;
  created_at: string;
  updated_at: string;
}

export interface ModelView {
  id: number;
  providerId: number;
  providerName: string;
  providerSlug: string;
  protocol: string;
  modelId: string;
  displayName: string;
  description: string;
  contextWindow: number | null;
  maxOutputTokens: number | null;
  capabilities: string[];
  pricing: {
    input: number | null;
    output: number | null;
    cached: number | null;
    currency: string;
    unit: string;
    source: string;
    updatedAt: string | null;
  };
  priceStatus: ModelPriceStatus;
  priceStatusLabel: string;
  status: ModelStatus;
  isEnabled: boolean;
  isFavorite: boolean;
  isDefault: boolean;
  lastTestedAt: string | null;
  lastTestOk: boolean | null;
  lastTestError: string | null;
  lastLatencyMs: number | null;
  successCount: number;
  failureCount: number;
  successRate: number | null;
  createdAt: string;
  updatedAt: string;
}

export const PRICE_STATUS_LABELS: Record<ModelPriceStatus, string> = {
  free: 'مجاني بالكامل',
  free_limited: 'مجاني ضمن حدود',
  free_trial: 'مجاني لفترة تجريبية',
  free_plan: 'مجاني عبر خطة',
  paid: 'مدفوع',
  unknown: 'السعر غير معروف',
};

export const FREE_STATUSES: ModelPriceStatus[] = ['free', 'free_limited', 'free_trial', 'free_plan'];

export interface ModelFilters {
  providerId?: number;
  type?: 'all' | 'free' | 'paid' | 'unknown';
  q?: string;
  capability?: string;
  status?: string;
  enabledOnly?: boolean;
  favoritesOnly?: boolean;
  sort?: 'name' | 'provider' | 'price' | 'context' | 'latency';
  limit?: number;
}

function parseCapabilities(value: string): string[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch {
    return [];
  }
}

export function toModelView(row: ModelRow & { provider_name?: string; provider_slug?: string; protocol?: string }): ModelView {
  const success = row.success_count ?? 0;
  const failure = row.failure_count ?? 0;
  const total = success + failure;
  return {
    id: row.id,
    providerId: row.provider_id,
    providerName: row.provider_name ?? '',
    providerSlug: row.provider_slug ?? '',
    protocol: row.protocol ?? 'openai',
    modelId: row.model_id,
    displayName: row.display_name ?? row.model_id,
    description: row.description ?? '',
    contextWindow: row.context_window,
    maxOutputTokens: row.max_output_tokens,
    capabilities: parseCapabilities(row.capabilities_json),
    pricing: {
      input: row.pricing_input,
      output: row.pricing_output,
      cached: row.pricing_cached,
      currency: row.currency,
      unit: row.pricing_unit,
      source: row.pricing_source,
      updatedAt: row.pricing_updated_at,
    },
    priceStatus: (row.price_status as ModelPriceStatus) ?? 'unknown',
    priceStatusLabel: PRICE_STATUS_LABELS[(row.price_status as ModelPriceStatus) ?? 'unknown'] ?? 'السعر غير معروف',
    status: (row.status as ModelStatus) ?? 'unknown',
    isEnabled: row.is_enabled === 1,
    isFavorite: row.is_favorite === 1,
    isDefault: row.is_default === 1,
    lastTestedAt: row.last_tested_at,
    lastTestOk: row.last_test_ok === null ? null : row.last_test_ok === 1,
    lastTestError: row.last_test_error,
    lastLatencyMs: row.last_latency_ms,
    successCount: success,
    failureCount: failure,
    successRate: total === 0 ? null : Math.round((success / total) * 1000) / 10,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listModelViews(db: D1Database, filters: ModelFilters = {}): Promise<ModelView[]> {
  const clauses: string[] = [];
  const binds: unknown[] = [];
  if (filters.providerId) {
    clauses.push('m.provider_id = ?');
    binds.push(filters.providerId);
  }
  if (filters.type === 'free') {
    clauses.push(`m.price_status IN ('free','free_limited','free_trial','free_plan')`);
  } else if (filters.type === 'paid') {
    clauses.push(`m.price_status = 'paid'`);
  } else if (filters.type === 'unknown') {
    clauses.push(`m.price_status = 'unknown'`);
  }
  if (filters.q) {
    clauses.push('(m.model_id LIKE ? OR m.display_name LIKE ? OR p.name LIKE ?)');
    binds.push(`%${filters.q}%`, `%${filters.q}%`, `%${filters.q}%`);
  }
  if (filters.capability) {
    clauses.push('m.capabilities_json LIKE ?');
    binds.push(`%"${filters.capability}"%`);
  }
  if (filters.status) {
    clauses.push('m.status = ?');
    binds.push(filters.status);
  }
  if (filters.enabledOnly) clauses.push('m.is_enabled = 1');
  if (filters.favoritesOnly) clauses.push('m.is_favorite = 1');

  const orderBy =
    filters.sort === 'price'
      ? `CASE m.price_status WHEN 'free' THEN 0 WHEN 'free_limited' THEN 1 WHEN 'free_trial' THEN 2 WHEN 'free_plan' THEN 3 WHEN 'paid' THEN 4 ELSE 5 END, m.pricing_input ASC`
      : filters.sort === 'context'
        ? 'm.context_window DESC'
        : filters.sort === 'latency'
          ? 'm.last_latency_ms ASC NULLS LAST'
          : filters.sort === 'provider'
            ? 'p.display_order ASC, m.model_id ASC'
            : 'm.display_name ASC, m.model_id ASC';

  const sql = `SELECT m.*, p.name AS provider_name, p.slug AS provider_slug, p.protocol AS protocol
    FROM ai_models m JOIN ai_providers p ON p.id = m.provider_id
    ${clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''}
    ORDER BY ${orderBy}
    LIMIT ?`;
  binds.push(Math.min(filters.limit ?? 500, 1000));
  const rows = await db.prepare(sql).bind(...binds).all<ModelRow & { provider_name: string; provider_slug: string; protocol: string }>();
  return (rows.results ?? []).map((row) => toModelView(row));
}

export async function countModelsByType(db: D1Database, providerId?: number): Promise<{ all: number; free: number; paid: number; unknown: number }> {
  const where = providerId ? 'WHERE provider_id = ?' : '';
  const bind = providerId ? [providerId] : [];
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS total,
        SUM(CASE WHEN price_status IN ('free','free_limited','free_trial','free_plan') THEN 1 ELSE 0 END) AS free,
        SUM(CASE WHEN price_status = 'paid' THEN 1 ELSE 0 END) AS paid,
        SUM(CASE WHEN price_status = 'unknown' THEN 1 ELSE 0 END) AS unknown
       FROM ai_models ${where}`
    )
    .bind(...bind)
    .first<{ total: number; free: number; paid: number; unknown: number }>();
  return { all: row?.total ?? 0, free: row?.free ?? 0, paid: row?.paid ?? 0, unknown: row?.unknown ?? 0 };
}

export async function getModelRow(db: D1Database, id: number): Promise<(ModelRow & { provider_name: string; provider_slug: string; protocol: string }) | null> {
  return (
    (await db
      .prepare(
        `SELECT m.*, p.name AS provider_name, p.slug AS provider_slug, p.protocol AS protocol
         FROM ai_models m JOIN ai_providers p ON p.id = m.provider_id WHERE m.id = ?`
      )
      .bind(id)
      .first<ModelRow & { provider_name: string; provider_slug: string; protocol: string }>()) ?? null
  );
}

export interface DiscoveryResult {
  providerId: number;
  discovered: number;
  added: number;
  updated: number;
  markedUnavailable: number;
  models: ModelView[];
  message: string;
  logId: number;
}

/** Reads the provider catalogue and persists the diff. Never deletes rows: history keeps its models. */
export async function syncProviderModels(
  env: { DB: D1Database; AI_SECRET_KEY?: string; JWT_SECRET?: string },
  provider: ProviderRow
): Promise<DiscoveryResult> {
  const logInsert = await env.DB.prepare(
    `INSERT INTO ai_discovery_logs (provider_id, status, started_at) VALUES (?, 'running', CURRENT_TIMESTAMP)`
  )
    .bind(provider.id)
    .run();
  const logId = Number(logInsert.meta?.last_row_id ?? 0);

  const apiKey = (await readSecret(env, provider.id)) ?? '';
  const config = providerConfigFromRow(provider, apiKey);

  let discovered: DiscoveredModel[] = [];
  try {
    if (!resolveEndpoint(config, 'models')) {
      throw new ProviderError('unsupported', 'هذه الخدمة لا توفر نقطة اكتشاف نماذج — أضف النماذج يدويًا');
    }
    discovered = await listModels(config);
  } catch (err) {
    const failure = err as ProviderError;
    await env.DB.prepare(
      `UPDATE ai_discovery_logs SET status = 'failed', message = ?, finished_at = CURRENT_TIMESTAMP WHERE id = ?`
    )
      .bind(failure.message ?? String(err), logId)
      .run();
    throw new AppError(failure.message ?? 'تعذّر جلب النماذج من الخدمة', 502, 'DISCOVERY_FAILED');
  }

  const existing = await env.DB.prepare('SELECT model_id FROM ai_models WHERE provider_id = ?')
    .bind(provider.id)
    .all<{ model_id: string }>();
  const existingIds = new Set((existing.results ?? []).map((row) => row.model_id));
  const seen = new Set<string>();
  let added = 0;
  let updated = 0;

  for (const model of discovered) {
    if (!model.modelId) continue;
    seen.add(model.modelId);
    const priceStatus: ModelPriceStatus = model.priceStatus ?? classifyPricing(model.pricing, model.pricingSource ?? 'none');
    const status: ModelStatus = model.status ?? 'available';
    const payload = {
      displayName: model.displayName ?? model.modelId,
      description: model.description ?? '',
      contextWindow: model.contextWindow ?? null,
      maxOutputTokens: model.maxOutputTokens ?? null,
      capabilities: JSON.stringify(model.capabilities ?? []),
      pricingInput: model.pricing?.input ?? null,
      pricingOutput: model.pricing?.output ?? null,
      pricingCached: model.pricing?.cached ?? null,
      currency: model.pricing?.currency ?? 'USD',
      pricingUnit: model.pricing?.unit ?? 'per_1m_tokens',
      pricingSource: model.pricingSource ?? 'none',
      priceStatus,
      raw: JSON.stringify(model.raw ?? {}),
    };

    if (existingIds.has(model.modelId)) {
      await env.DB.prepare(
        `UPDATE ai_models SET display_name = ?, description = ?, context_window = ?, max_output_tokens = ?,
           capabilities_json = ?, pricing_input = COALESCE(?, pricing_input), pricing_output = COALESCE(?, pricing_output),
           pricing_cached = COALESCE(?, pricing_cached), currency = ?, pricing_unit = ?,
           pricing_source = CASE WHEN ? = 'none' THEN pricing_source ELSE ? END,
           price_status = CASE WHEN ? = 'unknown' THEN price_status ELSE ? END,
           pricing_updated_at = CASE WHEN ? <> 'none' THEN CURRENT_TIMESTAMP ELSE pricing_updated_at END,
           status = ?, raw_json = ?, updated_at = CURRENT_TIMESTAMP
         WHERE provider_id = ? AND model_id = ?`
      )
        .bind(
          payload.displayName,
          payload.description,
          payload.contextWindow,
          payload.maxOutputTokens,
          payload.capabilities,
          payload.pricingInput,
          payload.pricingOutput,
          payload.pricingCached,
          payload.currency,
          payload.pricingUnit,
          payload.pricingSource,
          payload.pricingSource,
          payload.priceStatus,
          payload.priceStatus,
          payload.pricingSource,
          status,
          payload.raw,
          provider.id,
          model.modelId
        )
        .run();
      updated += 1;
    } else {
      await env.DB.prepare(
        `INSERT INTO ai_models (provider_id, model_id, display_name, description, context_window, max_output_tokens,
           capabilities_json, pricing_input, pricing_output, pricing_cached, currency, pricing_unit, pricing_source,
           price_status, pricing_updated_at, status, raw_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? <> 'none' THEN CURRENT_TIMESTAMP ELSE NULL END, ?, ?)`
      )
        .bind(
          provider.id,
          model.modelId,
          payload.displayName,
          payload.description,
          payload.contextWindow,
          payload.maxOutputTokens,
          payload.capabilities,
          payload.pricingInput,
          payload.pricingOutput,
          payload.pricingCached,
          payload.currency,
          payload.pricingUnit,
          payload.pricingSource,
          payload.priceStatus,
          payload.pricingSource,
          status,
          payload.raw
        )
        .run();
      added += 1;
    }
  }

  let markedUnavailable = 0;
  for (const modelId of existingIds) {
    if (seen.has(modelId)) continue;
    const res = await env.DB.prepare(
      `UPDATE ai_models SET status = 'unavailable', updated_at = CURRENT_TIMESTAMP
       WHERE provider_id = ? AND model_id = ? AND status <> 'unavailable'`
    )
      .bind(provider.id, modelId)
      .run();
    markedUnavailable += res.meta?.changes ?? 0;
  }

  const message =
    discovered.length === 0
      ? 'لم تُرجع الخدمة أي نموذج'
      : `تم اكتشاف ${discovered.length} نموذجًا من ${provider.name}`;

  await env.DB.prepare(
    `UPDATE ai_discovery_logs SET status = 'success', discovered_count = ?, added_count = ?, updated_count = ?,
       unavailable_count = ?, message = ?, finished_at = CURRENT_TIMESTAMP WHERE id = ?`
  )
    .bind(discovered.length, added, updated, markedUnavailable, message, logId)
    .run();

  const models = await listModelViews(env.DB, { providerId: provider.id, limit: 1000 });
  return {
    providerId: provider.id,
    discovered: discovered.length,
    added,
    updated,
    markedUnavailable,
    models,
    message,
    logId,
  };
}

export interface ModelTestResult {
  ok: boolean;
  latencyMs: number;
  model: string;
  text?: string;
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number };
  toolCalling?: boolean;
  error?: string;
  failureType?: string;
}

/** A real generation request — an HTTP 200 alone is not a pass. */
export async function testModel(
  env: { DB: D1Database; AI_SECRET_KEY?: string; JWT_SECRET?: string },
  modelRow: ModelRow,
  provider: ProviderRow,
  options: { withTools?: boolean } = {}
): Promise<ModelTestResult> {
  const apiKey = (await readSecret(env, provider.id)) ?? '';
  const config = providerConfigFromRow(provider, apiKey);
  const started = Date.now();
  const tools = options.withTools
    ? [
        {
          name: 'get_health',
          description: 'Returns the academy platform health flag. Call it when asked for status.',
          parameters: { type: 'object', properties: { scope: { type: 'string' } }, required: [] },
        },
      ]
    : undefined;

  try {
    const result: ChatResult = await chatCompletion(config, {
      model: modelRow.model_id,
      system: 'Answer with a single short word.',
      messages: [{ role: 'user', content: 'Reply with the word OK.' }],
      maxTokens: 32,
      temperature: 0,
      tools,
    });
    const latencyMs = Date.now() - started;
    const ok = result.text.length > 0 || result.toolCalls.length > 0;
    await env.DB.prepare(
      `UPDATE ai_models SET last_tested_at = CURRENT_TIMESTAMP, last_test_ok = ?, last_test_error = ?,
         last_latency_ms = ?, success_count = success_count + ?, failure_count = failure_count + ?,
         status = CASE WHEN ? = 1 THEN 'available' ELSE status END, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    )
      .bind(ok ? 1 : 0, ok ? null : 'empty response', latencyMs, ok ? 1 : 0, ok ? 0 : 1, ok ? 1 : 0, modelRow.id)
      .run();
    return {
      ok,
      latencyMs,
      model: modelRow.model_id,
      text: result.text.slice(0, 200),
      usage: result.usage,
      toolCalling: options.withTools ? result.toolCalls.length > 0 : undefined,
      error: ok ? undefined : 'الرد فارغ',
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    const failure = err as ProviderError;
    await env.DB.prepare(
      `UPDATE ai_models SET last_tested_at = CURRENT_TIMESTAMP, last_test_ok = 0, last_test_error = ?,
         last_latency_ms = ?, failure_count = failure_count + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    )
      .bind(failure.message ?? String(err), latencyMs, modelRow.id)
      .run();
    return {
      ok: false,
      latencyMs,
      model: modelRow.model_id,
      error: failure.message ?? String(err),
      failureType: failure.type ?? 'unknown',
    };
  }
}

export interface ModelPatch {
  displayName?: string;
  description?: string;
  contextWindow?: number | null;
  maxOutputTokens?: number | null;
  capabilities?: string[];
  priceStatus?: ModelPriceStatus;
  pricing?: { input?: number | null; output?: number | null; cached?: number | null; currency?: string; unit?: string };
  status?: ModelStatus;
  isEnabled?: boolean;
  isFavorite?: boolean;
  isDefault?: boolean;
}

export async function updateModel(db: D1Database, id: number, patch: ModelPatch): Promise<ModelView> {
  const row = await getModelRow(db, id);
  if (!row) throw new AppError('النموذج غير موجود', 404, 'NOT_FOUND');

  const sets: string[] = [];
  const binds: unknown[] = [];
  const push = (clause: string, value: unknown) => {
    sets.push(clause);
    binds.push(value);
  };

  if (patch.displayName !== undefined) push('display_name = ?', patch.displayName);
  if (patch.description !== undefined) push('description = ?', patch.description);
  if (patch.contextWindow !== undefined) push('context_window = ?', patch.contextWindow);
  if (patch.maxOutputTokens !== undefined) push('max_output_tokens = ?', patch.maxOutputTokens);
  if (patch.capabilities !== undefined) push('capabilities_json = ?', JSON.stringify(patch.capabilities));
  if (patch.status !== undefined) push('status = ?', patch.status);
  if (patch.isEnabled !== undefined) push('is_enabled = ?', patch.isEnabled ? 1 : 0);
  if (patch.isFavorite !== undefined) push('is_favorite = ?', patch.isFavorite ? 1 : 0);
  if (patch.isDefault !== undefined) push('is_default = ?', patch.isDefault ? 1 : 0);
  if (patch.priceStatus !== undefined) {
    push('price_status = ?', patch.priceStatus);
    push('pricing_source = ?', 'manual');
    sets.push('pricing_updated_at = CURRENT_TIMESTAMP');
  }
  if (patch.pricing) {
    if (patch.pricing.input !== undefined) push('pricing_input = ?', patch.pricing.input);
    if (patch.pricing.output !== undefined) push('pricing_output = ?', patch.pricing.output);
    if (patch.pricing.cached !== undefined) push('pricing_cached = ?', patch.pricing.cached);
    if (patch.pricing.currency) push('currency = ?', patch.pricing.currency);
    if (patch.pricing.unit) push('pricing_unit = ?', patch.pricing.unit);
    if (!patch.priceStatus) {
      push('price_status = ?', classifyPricing({ input: patch.pricing.input ?? undefined, output: patch.pricing.output ?? undefined }, 'manual'));
      push('pricing_source = ?', 'manual');
      sets.push('pricing_updated_at = CURRENT_TIMESTAMP');
    }
  }

  if (sets.length > 0) {
    sets.push('updated_at = CURRENT_TIMESTAMP');
    binds.push(id);
    await db.prepare(`UPDATE ai_models SET ${sets.join(', ')} WHERE id = ?`).bind(...binds).run();
  }
  if (patch.isDefault) {
    await db
      .prepare('UPDATE ai_models SET is_default = 0 WHERE provider_id = ? AND id <> ?')
      .bind(row.provider_id, id)
      .run();
  }
  const updated = await getModelRow(db, id);
  if (!updated) throw new AppError('النموذج غير موجود', 404, 'NOT_FOUND');
  return toModelView(updated);
}

export async function deleteModel(db: D1Database, id: number): Promise<void> {
  await db.prepare('DELETE FROM ai_models WHERE id = ?').bind(id).run();
}

export interface ManualModelInput {
  modelId: string;
  displayName?: string;
  description?: string;
  contextWindow?: number;
  maxOutputTokens?: number;
  capabilities?: string[];
  priceStatus?: ModelPriceStatus;
  pricing?: { input?: number; output?: number; cached?: number; currency?: string; unit?: string };
}

export async function addManualModel(db: D1Database, providerId: number, input: ManualModelInput): Promise<ModelView> {
  const priceStatus = input.priceStatus ?? classifyPricing(input.pricing, input.pricing ? 'manual' : 'none');
  await db
    .prepare(
      `INSERT INTO ai_models (provider_id, model_id, display_name, description, context_window, max_output_tokens,
         capabilities_json, pricing_input, pricing_output, pricing_cached, currency, pricing_unit, pricing_source,
         price_status, pricing_updated_at, status, raw_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'available', '{"manual":true}')
       ON CONFLICT(provider_id, model_id) DO UPDATE SET
         display_name = excluded.display_name, description = excluded.description,
         context_window = excluded.context_window, max_output_tokens = excluded.max_output_tokens,
         capabilities_json = excluded.capabilities_json, price_status = excluded.price_status,
         pricing_source = excluded.pricing_source, updated_at = CURRENT_TIMESTAMP`
    )
    .bind(
      providerId,
      input.modelId,
      input.displayName ?? input.modelId,
      input.description ?? '',
      input.contextWindow ?? null,
      input.maxOutputTokens ?? null,
      JSON.stringify(input.capabilities ?? ['chat']),
      input.pricing?.input ?? null,
      input.pricing?.output ?? null,
      input.pricing?.cached ?? null,
      input.pricing?.currency ?? 'USD',
      input.pricing?.unit ?? 'per_1m_tokens',
      input.pricing ? 'manual' : 'none',
      priceStatus,
      input.pricing ? new Date().toISOString() : null
    )
    .run();
  const row = await db
    .prepare(
      `SELECT m.*, p.name AS provider_name, p.slug AS provider_slug, p.protocol AS protocol
       FROM ai_models m JOIN ai_providers p ON p.id = m.provider_id
       WHERE m.provider_id = ? AND m.model_id = ?`
    )
    .bind(providerId, input.modelId)
    .first<ModelRow & { provider_name: string; provider_slug: string; protocol: string }>();
  if (!row) throw new AppError('تعذّر إضافة النموذج', 500, 'CREATE_FAILED');
  return toModelView(row);
}

/** Estimated cost in the model currency, only when real prices exist. */
export function estimateCost(
  model: { pricing_input: number | null; pricing_output: number | null; pricing_unit: string },
  usage: { promptTokens: number; completionTokens: number }
): number | null {
  if (model.pricing_input === null && model.pricing_output === null) return null;
  const unitDivisor = model.pricing_unit === 'per_1m_tokens' ? 1_000_000 : model.pricing_unit === 'per_1k_tokens' ? 1000 : 1;
  const input = ((model.pricing_input ?? 0) * usage.promptTokens) / unitDivisor;
  const output = ((model.pricing_output ?? 0) * usage.completionTokens) / unitDivisor;
  return Math.round((input + output) * 1_000_000) / 1_000_000;
}
