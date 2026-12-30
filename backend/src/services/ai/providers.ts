import { z } from 'zod';
import { decryptSecret, encryptSecret, resolveSecretKey } from './crypto';
import { assertSafeProviderUrl } from './ssrf';
import { pingProvider, resolveEndpoint, type PingResult, type ProviderConfig } from './adapters';
import { AppError } from '../../utils/response';
import type { ProviderProtocol } from './types';

const PROTOCOLS: ProviderProtocol[] = ['openai', 'anthropic', 'gemini', 'custom'];

export const providerInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9_-]{1,60}$/i)
    .optional(),
  providerName: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(400).optional(),
  providerType: z.enum(['cloud', 'local', 'gateway', 'custom']).optional(),
  protocol: z.enum(['openai', 'anthropic', 'gemini', 'custom']),
  category: z.string().trim().max(40).optional(),
  status: z.enum(['active', 'disabled']).optional(),
  isDefault: z.boolean().optional(),
  displayOrder: z.number().int().min(0).max(9999).optional(),
  baseUrl: z.string().trim().min(8).max(400),
  apiKey: z.string().trim().max(400).optional(),
  endpoints: z.record(z.string().trim().max(120)).optional(),
  headers: z.record(z.string().trim().max(400)).optional(),
  organizationId: z.string().trim().max(120).optional(),
  projectId: z.string().trim().max(120).optional(),
  timeoutMs: z.number().int().min(1000).max(180_000).optional(),
  maxRetries: z.number().int().min(0).max(5).optional(),
  rateLimitRpm: z.number().int().min(0).max(100_000).optional(),
});

export type ProviderInput = z.infer<typeof providerInputSchema>;

export interface ProviderRow {
  id: number;
  slug: string;
  name: string;
  provider_name: string;
  description: string | null;
  provider_type: string;
  protocol: string;
  category: string;
  status: string;
  is_default: number;
  display_order: number;
  base_url: string;
  endpoints_json: string;
  headers_json: string;
  organization_id: string | null;
  project_id: string | null;
  timeout_ms: number;
  max_retries: number;
  rate_limit_rpm: number | null;
  last_test_at: string | null;
  last_test_ok: number | null;
  last_test_error: string | null;
  last_test_latency_ms: number | null;
  created_at: string;
  updated_at: string;
}

export interface ProviderView {
  id: number;
  slug: string;
  name: string;
  providerName: string;
  description: string;
  providerType: string;
  protocol: string;
  category: string;
  status: string;
  isDefault: boolean;
  displayOrder: number;
  baseUrl: string;
  endpoints: Record<string, string>;
  headers: Record<string, string>;
  organizationId: string | null;
  projectId: string | null;
  timeoutMs: number;
  maxRetries: number;
  rateLimitRpm: number | null;
  hasKey: boolean;
  keyFingerprint: string | null;
  keyVersion: string | null;
  keyWeakSource: boolean;
  lastTestAt: string | null;
  lastTestOk: boolean | null;
  lastTestError: string | null;
  lastTestLatencyMs: number | null;
  modelCount: number;
  enabledModelCount: number;
  createdAt: string;
  updatedAt: string;
}

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `provider-${Date.now().toString(36)}`;
}

function allowPrivateUrls(env: { AI_ALLOW_PRIVATE_URLS?: string }): boolean {
  return (env.AI_ALLOW_PRIVATE_URLS ?? '').trim() === '1';
}

export function validateBaseUrl(baseUrl: string, env: { AI_ALLOW_PRIVATE_URLS?: string }): string {
  try {
    const url = assertSafeProviderUrl(baseUrl, { allowPrivate: allowPrivateUrls(env) });
    return url.toString().replace(/\/$/, '');
  } catch (err) {
    throw new AppError(err instanceof Error ? err.message : 'عنوان الخدمة غير صالح', 400, 'INVALID_BASE_URL');
  }
}

export function providerConfigFromRow(row: ProviderRow, apiKey: string): ProviderConfig {
  return {
    protocol: (PROTOCOLS.includes(row.protocol as ProviderProtocol) ? row.protocol : 'openai') as ProviderProtocol,
    baseUrl: row.base_url,
    apiKey,
    headers: parseJson<Record<string, string>>(row.headers_json, {}),
    endpoints: parseJson<Record<string, string>>(row.endpoints_json, {}),
    timeoutMs: row.timeout_ms || 45_000,
    organizationId: row.organization_id,
    projectId: row.project_id,
  };
}

export async function listProviders(db: D1Database): Promise<ProviderView[]> {
  const rows = await db
    .prepare(
      `SELECT p.*, s.fingerprint AS key_fingerprint, s.key_version AS key_version,
              (SELECT COUNT(*) FROM ai_models m WHERE m.provider_id = p.id) AS model_count,
              (SELECT COUNT(*) FROM ai_models m WHERE m.provider_id = p.id AND m.is_enabled = 1) AS enabled_model_count
       FROM ai_providers p
       LEFT JOIN ai_provider_secrets s ON s.provider_id = p.id
       ORDER BY p.display_order ASC, p.id ASC`
    )
    .all<ProviderRow & { key_fingerprint: string | null; key_version: string | null; model_count: number; enabled_model_count: number }>();
  return (rows.results ?? []).map((row) => toView(row));
}

function toView(
  row: ProviderRow & { key_fingerprint?: string | null; key_version?: string | null; model_count?: number; enabled_model_count?: number }
): ProviderView {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    providerName: row.provider_name,
    description: row.description ?? '',
    providerType: row.provider_type,
    protocol: row.protocol,
    category: row.category,
    status: row.status,
    isDefault: row.is_default === 1,
    displayOrder: row.display_order,
    baseUrl: row.base_url,
    endpoints: parseJson<Record<string, string>>(row.endpoints_json, {}),
    headers: parseJson<Record<string, string>>(row.headers_json, {}),
    organizationId: row.organization_id,
    projectId: row.project_id,
    timeoutMs: row.timeout_ms,
    maxRetries: row.max_retries,
    rateLimitRpm: row.rate_limit_rpm,
    hasKey: Boolean(row.key_fingerprint),
    keyFingerprint: row.key_fingerprint ?? null,
    keyVersion: row.key_version ?? null,
    keyWeakSource: row.key_version === 'derived',
    lastTestAt: row.last_test_at,
    lastTestOk: row.last_test_ok === null ? null : row.last_test_ok === 1,
    lastTestError: row.last_test_error,
    lastTestLatencyMs: row.last_test_latency_ms,
    modelCount: row.model_count ?? 0,
    enabledModelCount: row.enabled_model_count ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getProviderRow(db: D1Database, idOrSlug: number | string): Promise<ProviderRow | null> {
  const query =
    typeof idOrSlug === 'number'
      ? db.prepare('SELECT * FROM ai_providers WHERE id = ?').bind(idOrSlug)
      : db.prepare('SELECT * FROM ai_providers WHERE slug = ?').bind(idOrSlug);
  return (await query.first<ProviderRow>()) ?? null;
}

export async function getProviderView(db: D1Database, id: number): Promise<ProviderView | null> {
  const row = await db
    .prepare(
      `SELECT p.*, s.fingerprint AS key_fingerprint, s.key_version AS key_version,
              (SELECT COUNT(*) FROM ai_models m WHERE m.provider_id = p.id) AS model_count,
              (SELECT COUNT(*) FROM ai_models m WHERE m.provider_id = p.id AND m.is_enabled = 1) AS enabled_model_count
       FROM ai_providers p LEFT JOIN ai_provider_secrets s ON s.provider_id = p.id
       WHERE p.id = ?`
    )
    .bind(id)
    .first<ProviderRow & { key_fingerprint: string | null; key_version: string | null; model_count: number; enabled_model_count: number }>();
  return row ? toView(row) : null;
}

export async function createProvider(
  env: { DB: D1Database; AI_SECRET_KEY?: string; JWT_SECRET?: string; AI_ALLOW_PRIVATE_URLS?: string },
  input: ProviderInput
): Promise<ProviderView> {
  const baseUrl = validateBaseUrl(input.baseUrl, env);
  const slug = input.slug ?? slugify(input.name);
  const existing = await env.DB.prepare('SELECT id FROM ai_providers WHERE slug = ?').bind(slug).first();
  if (existing) throw new AppError('معرّف الخدمة مستخدم بالفعل', 409, 'DUPLICATE_SLUG');

  const result = await env.DB.prepare(
    `INSERT INTO ai_providers
      (slug, name, provider_name, description, provider_type, protocol, category, status, is_default, display_order,
       base_url, endpoints_json, headers_json, organization_id, project_id, timeout_ms, max_retries, rate_limit_rpm)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      slug,
      input.name,
      input.providerName ?? input.name,
      input.description ?? null,
      input.providerType ?? 'cloud',
      input.protocol,
      input.category ?? 'general',
      input.status ?? 'active',
      input.isDefault ? 1 : 0,
      input.displayOrder ?? 100,
      baseUrl,
      JSON.stringify(input.endpoints ?? {}),
      JSON.stringify(input.headers ?? {}),
      input.organizationId ?? null,
      input.projectId ?? null,
      input.timeoutMs ?? 45_000,
      input.maxRetries ?? 2,
      input.rateLimitRpm ?? null
    )
    .run();

  const providerId = Number(result.meta?.last_row_id ?? 0);
  if (input.isDefault) await clearOtherDefaults(env.DB, providerId);
  if (input.apiKey) await saveSecret(env, providerId, input.apiKey);
  const view = await getProviderView(env.DB, providerId);
  if (!view) throw new AppError('تعذّر إنشاء الخدمة', 500, 'CREATE_FAILED');
  return view;
}

async function clearOtherDefaults(db: D1Database, keepId: number): Promise<void> {
  await db.prepare('UPDATE ai_providers SET is_default = 0 WHERE id <> ?').bind(keepId).run();
}

export async function saveSecret(
  env: { DB: D1Database; AI_SECRET_KEY?: string; JWT_SECRET?: string },
  providerId: number,
  apiKey: string
): Promise<void> {
  const source = await resolveSecretKey(env);
  const encrypted = await encryptSecret(apiKey, source);
  await env.DB.prepare(
    `INSERT INTO ai_provider_secrets (provider_id, ciphertext, iv, key_version, fingerprint, updated_at)
     VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(provider_id) DO UPDATE SET
       ciphertext = excluded.ciphertext, iv = excluded.iv, key_version = excluded.key_version,
       fingerprint = excluded.fingerprint, updated_at = CURRENT_TIMESTAMP`
  )
    .bind(providerId, encrypted.ciphertext, encrypted.iv, encrypted.keyVersion, encrypted.fingerprint)
    .run();
}

export async function readSecret(
  env: { DB: D1Database; AI_SECRET_KEY?: string; JWT_SECRET?: string },
  providerId: number
): Promise<string | null> {
  const row = await env.DB.prepare('SELECT ciphertext, iv FROM ai_provider_secrets WHERE provider_id = ?')
    .bind(providerId)
    .first<{ ciphertext: string; iv: string }>();
  if (!row) return null;
  const source = await resolveSecretKey(env);
  try {
    return await decryptSecret(row, source);
  } catch {
    throw new AppError('تعذّر فك تشفير مفتاح الخدمة — تأكد من ثبات AI_SECRET_KEY', 500, 'SECRET_DECRYPT_FAILED');
  }
}

export async function updateProvider(
  env: { DB: D1Database; AI_SECRET_KEY?: string; JWT_SECRET?: string; AI_ALLOW_PRIVATE_URLS?: string },
  id: number,
  input: Partial<ProviderInput>
): Promise<ProviderView> {
  const current = await getProviderRow(env.DB, id);
  if (!current) throw new AppError('الخدمة غير موجودة', 404, 'NOT_FOUND');
  const baseUrl = input.baseUrl ? validateBaseUrl(input.baseUrl, env) : current.base_url;

  await env.DB.prepare(
    `UPDATE ai_providers SET
       name = ?, provider_name = ?, description = ?, provider_type = ?, protocol = ?, category = ?, status = ?,
       is_default = ?, display_order = ?, base_url = ?, endpoints_json = ?, headers_json = ?,
       organization_id = ?, project_id = ?, timeout_ms = ?, max_retries = ?, rate_limit_rpm = ?,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(
      input.name ?? current.name,
      input.providerName ?? current.provider_name,
      input.description ?? current.description,
      input.providerType ?? current.provider_type,
      input.protocol ?? current.protocol,
      input.category ?? current.category,
      input.status ?? current.status,
      input.isDefault === undefined ? current.is_default : input.isDefault ? 1 : 0,
      input.displayOrder ?? current.display_order,
      baseUrl,
      input.endpoints ? JSON.stringify(input.endpoints) : current.endpoints_json,
      input.headers ? JSON.stringify(input.headers) : current.headers_json,
      input.organizationId ?? current.organization_id,
      input.projectId ?? current.project_id,
      input.timeoutMs ?? current.timeout_ms,
      input.maxRetries ?? current.max_retries,
      input.rateLimitRpm ?? current.rate_limit_rpm,
      id
    )
    .run();

  if (input.isDefault) await clearOtherDefaults(env.DB, id);
  if (input.apiKey) await saveSecret(env, id, input.apiKey);
  const view = await getProviderView(env.DB, id);
  if (!view) throw new AppError('الخدمة غير موجودة', 404, 'NOT_FOUND');
  return view;
}

export async function deleteProvider(db: D1Database, id: number): Promise<void> {
  await db.prepare('DELETE FROM ai_provider_secrets WHERE provider_id = ?').bind(id).run();
  await db.prepare('DELETE FROM ai_providers WHERE id = ?').bind(id).run();
}

export async function testProviderConnection(
  env: { DB: D1Database; AI_SECRET_KEY?: string; JWT_SECRET?: string },
  id: number
): Promise<PingResult> {
  const row = await getProviderRow(env.DB, id);
  if (!row) throw new AppError('الخدمة غير موجودة', 404, 'NOT_FOUND');
  const apiKey = (await readSecret(env, id)) ?? '';
  const result = await pingProvider(providerConfigFromRow(row, apiKey));
  await env.DB.prepare(
    `UPDATE ai_providers SET last_test_at = CURRENT_TIMESTAMP, last_test_ok = ?, last_test_error = ?,
       last_test_latency_ms = ?, status = CASE WHEN ? = 1 THEN 'active'
         WHEN status = 'disabled' THEN 'disabled' ELSE 'unavailable' END,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(result.ok ? 1 : 0, result.ok ? null : result.error ?? 'unknown', result.latencyMs, result.ok ? 1 : 0, id)
    .run();
  return result;
}

export interface ResolvedProvider {
  row: ProviderRow;
  config: ProviderConfig;
}

export async function resolveProvider(
  env: { DB: D1Database; AI_SECRET_KEY?: string; JWT_SECRET?: string },
  id: number
): Promise<ResolvedProvider | null> {
  const row = await getProviderRow(env.DB, id);
  if (!row) return null;
  const apiKey = (await readSecret(env, id)) ?? '';
  return { row, config: providerConfigFromRow(row, apiKey) };
}

export function supportedEndpoints(protocol: string): string[] {
  const config = { protocol: protocol as ProviderProtocol, endpoints: {} };
  return ['chat', 'models', 'embeddings', 'images', 'audio'].filter((key) => Boolean(resolveEndpoint(config, key)));
}
