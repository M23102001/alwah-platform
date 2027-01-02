import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { requireAuth } from '../middlewares/auth';
import { apiRateLimit } from '../middlewares/rateLimit';
import { requireRole } from '../middlewares/rbac';
import { AppError, ok } from '../utils/response';
import { listModels, classifyPricing, inferCapabilities } from '../services/ai/adapters';
import {
  addManualModel,
  countModelsByType,
  deleteModel,
  getModelRow,
  listModelViews,
  syncProviderModels,
  testModel,
  toModelView,
  updateModel,
  PRICE_STATUS_LABELS,
} from '../services/ai/models';
import {
  createProvider,
  deleteProvider,
  getProviderRow,
  getProviderView,
  listProviders,
  providerInputSchema,
  resolveProvider,
  supportedEndpoints,
  testProviderConnection,
  updateProvider,
} from '../services/ai/providers';
import { executeWithFailover, loadPolicy, previewRouting, savePolicy } from '../services/ai/orchestrator';
import { usageSummary } from '../services/ai/usage';
import { logAudit } from '../utils/audit';
import type { Bindings, Variables } from '../types/env';

export const aiPlatformRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

aiPlatformRoutes.use('*', requireAuth());
aiPlatformRoutes.use('*', apiRateLimit({ bucket: 'ai-platform', max: 120, windowMs: 60_000 }));
const admin = requireRole('admin');

function audit(
  c: Context<{ Bindings: Bindings; Variables: Variables }>,
  action: string,
  targetType: string,
  targetId: string | number | null,
  details = ''
) {
  void logAudit(c.env.DB, c.get('user'), action, targetType, targetId, details);
}

function numParam(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/* ---------------------------------------------------------- providers */

aiPlatformRoutes.get('/providers', admin, async (c) => {
  const providers = await listProviders(c.env.DB);
  return ok(c, { providers, protocols: supportedEndpoints('openai') });
});

aiPlatformRoutes.post('/providers', admin, async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = providerInputSchema.safeParse(body);
  if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 400, 'VALIDATION_ERROR');
  const provider = await createProvider(c.env, parsed.data);
  audit(c, 'AI_PROVIDER_CREATE', 'ai_providers', provider.id, `${provider.name} · ${provider.protocol} · ${provider.baseUrl}`);
  return ok(c, { provider }, 201);
});

aiPlatformRoutes.get('/providers/health', admin, async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT h.*, p.name AS provider_name, p.slug AS provider_slug
     FROM ai_provider_health h JOIN ai_providers p ON p.id = h.provider_id
     ORDER BY h.updated_at DESC LIMIT 200`
  ).all();
  return ok(c, { health: rows.results ?? [] });
});

aiPlatformRoutes.post('/providers/:id/health/reset', admin, async (c) => {
  const id = numParam(c.req.param('id'));
  if (!id) throw new AppError('معرّف غير صالح', 400, 'INVALID_ID');
  await c.env.DB.prepare(`DELETE FROM ai_provider_health WHERE provider_id = ?`).bind(id).run();
  await c.env.DB.prepare(
    `UPDATE ai_providers SET status = CASE WHEN status IN ('auth_failed','unavailable','rate_limited') THEN 'active' ELSE status END,
       updated_at = CURRENT_TIMESTAMP WHERE id = ?`
  )
    .bind(id)
    .run();
  audit(c, 'AI_BREAKER_RESET', 'ai_providers', id, 'manual reset by admin');
  return ok(c, { reset: true });
});

aiPlatformRoutes.get('/providers/:id', admin, async (c) => {
  const id = numParam(c.req.param('id'));
  if (!id) throw new AppError('معرّف غير صالح', 400, 'INVALID_ID');
  const provider = await getProviderView(c.env.DB, id);
  if (!provider) throw new AppError('الخدمة غير موجودة', 404, 'NOT_FOUND');
  const counts = await countModelsByType(c.env.DB, id);
  return ok(c, { provider, counts, endpoints: supportedEndpoints(provider.protocol) });
});

aiPlatformRoutes.put('/providers/:id', admin, async (c) => {
  const id = numParam(c.req.param('id'));
  if (!id) throw new AppError('معرّف غير صالح', 400, 'INVALID_ID');
  const body = await c.req.json().catch(() => null);
  const parsed = providerInputSchema.partial().safeParse(body);
  if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 400, 'VALIDATION_ERROR');
  const provider = await updateProvider(c.env, id, parsed.data);
  audit(
    c,
    'AI_PROVIDER_UPDATE',
    'ai_providers',
    id,
    `${provider.name}${parsed.data.apiKey ? ' · key rotated' : ''}${parsed.data.status ? ` · status=${parsed.data.status}` : ''}`
  );
  return ok(c, { provider });
});

aiPlatformRoutes.delete('/providers/:id', admin, async (c) => {
  const id = numParam(c.req.param('id'));
  if (!id) throw new AppError('معرّف غير صالح', 400, 'INVALID_ID');
  await deleteProvider(c.env.DB, id);
  audit(c, 'AI_PROVIDER_DELETE', 'ai_providers', id, 'provider and models removed');
  return ok(c, { deleted: true });
});

aiPlatformRoutes.post('/providers/:id/test', admin, async (c) => {
  const id = numParam(c.req.param('id'));
  if (!id) throw new AppError('معرّف غير صالح', 400, 'INVALID_ID');
  const result = await testProviderConnection(c.env, id);
  const provider = await getProviderView(c.env.DB, id);
  audit(c, 'AI_PROVIDER_TEST', 'ai_providers', id, `${result.ok ? 'ok' : 'failed'} · ${result.latencyMs}ms${result.error ? ` · ${result.error}` : ''}`);
  return ok(c, { result, provider });
});

aiPlatformRoutes.post('/providers/:id/models/discover', admin, async (c) => {
  const id = numParam(c.req.param('id'));
  if (!id) throw new AppError('معرّف غير صالح', 400, 'INVALID_ID');
  const resolved = await resolveProvider(c.env, id);
  if (!resolved) throw new AppError('الخدمة غير موجودة', 404, 'NOT_FOUND');

  const found = await listModels(resolved.config);
  const existing = await c.env.DB.prepare('SELECT model_id FROM ai_models WHERE provider_id = ?')
    .bind(id)
    .all<{ model_id: string }>();
  const existingIds = new Set((existing.results ?? []).map((row) => row.model_id));

  const preview = found.map((model) => {
    const priceStatus = model.priceStatus ?? classifyPricing(model.pricing, model.pricingSource ?? 'none');
    return {
      modelId: model.modelId,
      displayName: model.displayName ?? model.modelId,
      description: model.description ?? '',
      contextWindow: model.contextWindow ?? null,
      maxOutputTokens: model.maxOutputTokens ?? null,
      capabilities: model.capabilities.length > 0 ? model.capabilities : inferCapabilities(model.modelId),
      priceStatus,
      priceStatusLabel: PRICE_STATUS_LABELS[priceStatus],
      pricing: model.pricing ?? null,
      pricingSource: model.pricingSource ?? 'none',
      isNew: !existingIds.has(model.modelId),
    };
  });

  return ok(c, {
    providerId: id,
    discovered: preview.length,
    newCount: preview.filter((item) => item.isNew).length,
    models: preview,
    source: resolved.row.protocol === 'openai' ? 'provider_models_api' : `${resolved.row.protocol}_models_api`,
  });
});

aiPlatformRoutes.post('/providers/:id/models/sync', admin, async (c) => {
  const id = numParam(c.req.param('id'));
  if (!id) throw new AppError('معرّف غير صالح', 400, 'INVALID_ID');
  const provider = await getProviderRow(c.env.DB, id);
  if (!provider) throw new AppError('الخدمة غير موجودة', 404, 'NOT_FOUND');
  const result = await syncProviderModels(c.env, provider);
  return ok(c, result);
});


/* ------------------------------------------------------------- models */

const modelQuerySchema = z.object({
  type: z.enum(['all', 'free', 'paid', 'unknown']).optional(),
  providerId: z.coerce.number().int().positive().optional(),
  q: z.string().trim().max(120).optional(),
  capability: z.string().trim().max(40).optional(),
  status: z.string().trim().max(20).optional(),
  sort: z.enum(['name', 'provider', 'price', 'context', 'latency']).optional(),
  favoritesOnly: z.coerce.boolean().optional(),
  enabledOnly: z.coerce.boolean().optional(),
});

aiPlatformRoutes.get('/models', admin, async (c) => {
  const parsed = modelQuerySchema.safeParse(Object.fromEntries(new URL(c.req.url).searchParams));
  if (!parsed.success) throw new AppError('فلاتر غير صالحة', 400, 'VALIDATION_ERROR');
  const filters = parsed.data;
  const models = await listModelViews(c.env.DB, { ...filters, type: filters.type ?? 'all' });
  const counts = await countModelsByType(c.env.DB, filters.providerId);
  return ok(c, { models, counts, type: filters.type ?? 'all' });
});

aiPlatformRoutes.get('/models/counts', admin, async (c) => {
  const providerId = numParam(c.req.query('providerId'));
  const counts = await countModelsByType(c.env.DB, providerId);
  return ok(c, { counts });
});

const manualModelSchema = z.object({
  providerId: z.number().int().positive(),
  modelId: z.string().trim().min(1).max(200),
  displayName: z.string().trim().max(200).optional(),
  description: z.string().trim().max(600).optional(),
  contextWindow: z.number().int().positive().optional(),
  maxOutputTokens: z.number().int().positive().optional(),
  capabilities: z.array(z.string().trim().max(40)).optional(),
  priceStatus: z.enum(['free', 'free_limited', 'free_trial', 'free_plan', 'paid', 'unknown']).optional(),
  pricing: z
    .object({
      input: z.number().nonnegative().optional(),
      output: z.number().nonnegative().optional(),
      cached: z.number().nonnegative().optional(),
      currency: z.string().trim().max(8).optional(),
      unit: z.enum(['per_1m_tokens', 'per_1k_tokens', 'per_token']).optional(),
    })
    .optional(),
});

aiPlatformRoutes.post('/models', admin, async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = manualModelSchema.safeParse(body);
  if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 400, 'VALIDATION_ERROR');
  const { providerId, ...rest } = parsed.data;
  const provider = await getProviderRow(c.env.DB, providerId);
  if (!provider) throw new AppError('الخدمة غير موجودة', 404, 'NOT_FOUND');
  const model = await addManualModel(c.env.DB, providerId, rest);
  return ok(c, { model }, 201);
});

aiPlatformRoutes.get('/models/:id', admin, async (c) => {
  const id = numParam(c.req.param('id'));
  if (!id) throw new AppError('معرّف غير صالح', 400, 'INVALID_ID');
  const row = await getModelRow(c.env.DB, id);
  if (!row) throw new AppError('النموذج غير موجود', 404, 'NOT_FOUND');
  return ok(c, { model: toModelView(row) });
});

const modelPatchSchema = z.object({
  displayName: z.string().trim().max(200).optional(),
  description: z.string().trim().max(600).optional(),
  contextWindow: z.number().int().positive().nullable().optional(),
  maxOutputTokens: z.number().int().positive().nullable().optional(),
  capabilities: z.array(z.string().trim().max(40)).optional(),
  priceStatus: z.enum(['free', 'free_limited', 'free_trial', 'free_plan', 'paid', 'unknown']).optional(),
  pricing: z
    .object({
      input: z.number().nonnegative().nullable().optional(),
      output: z.number().nonnegative().nullable().optional(),
      cached: z.number().nonnegative().nullable().optional(),
      currency: z.string().trim().max(8).optional(),
      unit: z.enum(['per_1m_tokens', 'per_1k_tokens', 'per_token']).optional(),
    })
    .optional(),
  status: z.enum(['new', 'available', 'unavailable', 'deprecated', 'unknown']).optional(),
  isEnabled: z.boolean().optional(),
  isFavorite: z.boolean().optional(),
  isDefault: z.boolean().optional(),
});

aiPlatformRoutes.put('/models/:id', admin, async (c) => {
  const id = numParam(c.req.param('id'));
  if (!id) throw new AppError('معرّف غير صالح', 400, 'INVALID_ID');
  const body = await c.req.json().catch(() => null);
  const parsed = modelPatchSchema.safeParse(body);
  if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 400, 'VALIDATION_ERROR');
  const model = await updateModel(c.env.DB, id, parsed.data);
  return ok(c, { model });
});

aiPlatformRoutes.delete('/models/:id', admin, async (c) => {
  const id = numParam(c.req.param('id'));
  if (!id) throw new AppError('معرّف غير صالح', 400, 'INVALID_ID');
  await deleteModel(c.env.DB, id);
  return ok(c, { deleted: true });
});

aiPlatformRoutes.post('/models/:id/test', admin, async (c) => {
  const id = numParam(c.req.param('id'));
  if (!id) throw new AppError('معرّف غير صالح', 400, 'INVALID_ID');
  const row = await getModelRow(c.env.DB, id);
  if (!row) throw new AppError('النموذج غير موجود', 404, 'NOT_FOUND');
  const provider = await getProviderRow(c.env.DB, row.provider_id);
  if (!provider) throw new AppError('الخدمة غير موجودة', 404, 'NOT_FOUND');
  const body = await c.req.json().catch(() => ({}));
  const withTools = Boolean((body as { withTools?: boolean })?.withTools);
  const result = await testModel(c.env, row, provider, { withTools });
  const model = await getModelRow(c.env.DB, id);
  audit(c, 'AI_MODEL_TEST', 'ai_models', id, `${result.ok ? 'ok' : 'failed'} · ${result.latencyMs}ms`);
  return ok(c, { result, model: model ? toModelView(model) : null });
});

aiPlatformRoutes.get('/price-labels', (c) => ok(c, { labels: PRICE_STATUS_LABELS }));

/* ------------------------------------------------ routing, failover, usage */

aiPlatformRoutes.get('/routing', admin, async (c) => {
  const policy = await loadPolicy(c.env.DB);
  const providers = await listProviders(c.env.DB);
  const counts = await countModelsByType(c.env.DB);
  return ok(c, { policy, providers, counts });
});

const policySchema = z.object({
  mode: z.enum(['auto', 'fast', 'quality', 'economy', 'free', 'manual']).optional(),
  primaryProviderId: z.number().int().positive().nullable().optional(),
  primaryModel: z.string().trim().max(200).nullable().optional(),
  secondaryProviderId: z.number().int().positive().nullable().optional(),
  secondaryModel: z.string().trim().max(200).nullable().optional(),
  allowedProviderIds: z.array(z.number().int().positive()).optional(),
  disallowedProviderIds: z.array(z.number().int().positive()).optional(),
  taskModels: z.record(z.string().trim().max(200)).optional(),
  failoverEnabled: z.boolean().optional(),
  maxRetries: z.number().int().min(0).max(5).optional(),
  maxSwitches: z.number().int().min(0).max(5).optional(),
  retryDelayMs: z.number().int().min(0).max(10_000).optional(),
  timeoutMs: z.number().int().min(1000).max(180_000).optional(),
  maxCostPerRequest: z.number().nonnegative().nullable().optional(),
  monthlyBudget: z.number().nonnegative().nullable().optional(),
  preferLatency: z.boolean().optional(),
});

aiPlatformRoutes.put('/routing', admin, async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = policySchema.safeParse(body);
  if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 400, 'VALIDATION_ERROR');
  const policy = await savePolicy(c.env.DB, parsed.data);
  audit(c, 'AI_ROUTING_UPDATE', 'ai_routing_policy', 1, `mode=${policy.mode} failover=${policy.failoverEnabled}`);
  return ok(c, { policy });
});

aiPlatformRoutes.post('/routing/preview', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = z
    .object({
      message: z.string().trim().min(1).max(4000),
      hasImages: z.boolean().optional(),
      hasFiles: z.boolean().optional(),
      mode: z.enum(['auto', 'fast', 'quality', 'economy', 'free', 'manual']).optional(),
    })
    .safeParse(body);
  if (!parsed.success) throw new AppError('رسالة غير صالحة للمعاينة', 400, 'VALIDATION_ERROR');
  const user = c.get('user');
  const preview = await previewRouting(c.env, {
    message: parsed.data.message,
    hasImages: parsed.data.hasImages,
    hasFiles: parsed.data.hasFiles,
    mode: parsed.data.mode,
    userId: user.role === 'admin' ? undefined : user.id,
  });
  return ok(c, preview);
});

aiPlatformRoutes.get('/failover/logs', admin, async (c) => {
  const limit = Math.min(Number(c.req.query('limit') ?? 50) || 50, 200);
  const rows = await c.env.DB.prepare(
    `SELECT f.*, fp.name AS from_provider_name, tp.name AS to_provider_name
     FROM ai_failover_logs f
     LEFT JOIN ai_providers fp ON fp.id = f.from_provider_id
     LEFT JOIN ai_providers tp ON tp.id = f.to_provider_id
     ORDER BY f.id DESC LIMIT ?`
  )
    .bind(limit)
    .all();
  return ok(c, { logs: rows.results ?? [] });
});

aiPlatformRoutes.get('/usage/summary', admin, async (c) => {
  const days = Math.min(Math.max(Number(c.req.query('days') ?? 30) || 30, 1), 365);
  const summary = await usageSummary(c.env.DB, days);
  const policy = await loadPolicy(c.env.DB);
  const spend = await c.env.DB.prepare(
    `SELECT SUM(CASE WHEN cost_estimate IS NOT NULL THEN cost_estimate ELSE 0 END) AS cost
     FROM ai_usage_logs WHERE created_at >= datetime('now', 'start of month')`
  ).first<{ cost: number | null }>();
  return ok(c, {
    summary,
    budget: {
      monthlyBudget: policy.monthlyBudget,
      spentThisMonth: spend?.cost === null || spend?.cost === undefined ? null : Math.round(spend.cost * 1_000_000) / 1_000_000,
      currency: 'USD',
    },
  });
});

aiPlatformRoutes.post('/complete', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = z
    .object({
      message: z.string().trim().min(1).max(8000),
      system: z.string().trim().max(4000).optional(),
      mode: z.enum(['auto', 'fast', 'quality', 'economy', 'free', 'manual']).optional(),
      providerId: z.number().int().positive().optional(),
      modelId: z.string().trim().max(200).optional(),
      conversationId: z.string().trim().max(80).optional(),
      allowPaidFallback: z.boolean().optional(),
      maxTokens: z.number().int().min(16).max(4096).optional(),
    })
    .safeParse(body);
  if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? 'بيانات غير صالحة', 400, 'VALIDATION_ERROR');
  const user = c.get('user');
  const manual =
    parsed.data.providerId && parsed.data.modelId
      ? { providerId: parsed.data.providerId, modelId: parsed.data.modelId }
      : undefined;
  if (parsed.data.mode === 'manual' && !manual) {
    throw new AppError('الوضع اليدوي يتطلب اختيار الخدمة والنموذج', 400, 'MANUAL_SELECTION_REQUIRED');
  }
  const result = await executeWithFailover(c.env, {
    message: parsed.data.message,
    messages: [{ role: 'user', content: parsed.data.message }],
    system: parsed.data.system,
    mode: parsed.data.mode,
    manual,
    userId: user.id,
    conversationId: parsed.data.conversationId,
    allowPaidFallback: parsed.data.allowPaidFallback,
    maxTokens: parsed.data.maxTokens,
  });
  return ok(c, result);
});
