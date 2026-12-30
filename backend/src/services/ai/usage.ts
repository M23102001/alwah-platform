export interface UsageEntry {
  userId?: number | null;
  conversationId?: string | null;
  providerId: number | null;
  modelId: string | null;
  taskType: string;
  mode: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costEstimate?: number | null;
  currency?: string;
  latencyMs: number;
  status: 'ok' | 'failed';
  failoverCount?: number;
  errorCode?: string | null;
}

export async function logUsage(db: D1Database, entry: UsageEntry): Promise<void> {
  await db
    .prepare(
      `INSERT INTO ai_usage_logs (user_id, conversation_id, provider_id, model_id, task_type, mode,
         prompt_tokens, completion_tokens, total_tokens, cost_estimate, currency, latency_ms, status,
         failover_count, error_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      entry.userId ?? null,
      entry.conversationId ?? null,
      entry.providerId,
      entry.modelId,
      entry.taskType,
      entry.mode,
      entry.promptTokens,
      entry.completionTokens,
      entry.totalTokens,
      entry.costEstimate ?? null,
      entry.currency ?? 'USD',
      entry.latencyMs,
      entry.status,
      entry.failoverCount ?? 0,
      entry.errorCode ?? null
    )
    .run();
}

export interface UsageSummary {
  totalRequests: number;
  successful: number;
  failed: number;
  failovers: number;
  tokens: { prompt: number; completion: number; total: number };
  cost: { total: number | null; currency: string; pricedRequests: number };
  avgLatencyMs: number | null;
  byProvider: Array<{ providerId: number | null; providerName: string; requests: number; tokens: number; failures: number; cost: number | null }>;
  byModel: Array<{ modelId: string; providerName: string; requests: number; tokens: number; avgLatency: number | null }>;
  daily: Array<{ day: string; requests: number; failures: number; tokens: number }>;
  availability: Array<{ providerId: number; providerName: string; successRate: number | null; state: string; lastError: string | null }>;
}

export async function usageSummary(db: D1Database, days = 30): Promise<UsageSummary> {
  const since = `-${Math.max(1, Math.min(days, 365))} days`;
  const totals = await db
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status = 'ok' THEN 1 ELSE 0 END) AS ok,
              SUM(CASE WHEN status <> 'ok' THEN 1 ELSE 0 END) AS failed,
              SUM(failover_count) AS failovers,
              SUM(prompt_tokens) AS prompt, SUM(completion_tokens) AS completion, SUM(total_tokens) AS tokens,
              SUM(CASE WHEN cost_estimate IS NOT NULL THEN cost_estimate ELSE 0 END) AS cost,
              SUM(CASE WHEN cost_estimate IS NOT NULL THEN 1 ELSE 0 END) AS priced,
              AVG(latency_ms) AS latency
       FROM ai_usage_logs WHERE created_at >= datetime('now', ?)`
    )
    .bind(since)
    .first<{
      total: number;
      ok: number;
      failed: number;
      failovers: number | null;
      prompt: number | null;
      completion: number | null;
      tokens: number | null;
      cost: number | null;
      priced: number | null;
      latency: number | null;
    }>();

  const byProvider = await db
    .prepare(
      `SELECT u.provider_id, COALESCE(p.name, 'غير معروف') AS provider_name, COUNT(*) AS requests,
              SUM(u.total_tokens) AS tokens, SUM(CASE WHEN u.status <> 'ok' THEN 1 ELSE 0 END) AS failures,
              SUM(CASE WHEN u.cost_estimate IS NOT NULL THEN u.cost_estimate ELSE 0 END) AS cost,
              SUM(CASE WHEN u.cost_estimate IS NOT NULL THEN 1 ELSE 0 END) AS priced
       FROM ai_usage_logs u LEFT JOIN ai_providers p ON p.id = u.provider_id
       WHERE u.created_at >= datetime('now', ?)
       GROUP BY u.provider_id ORDER BY requests DESC LIMIT 20`
    )
    .bind(since)
    .all<{ provider_id: number | null; provider_name: string; requests: number; tokens: number; failures: number; cost: number; priced: number }>();

  const byModel = await db
    .prepare(
      `SELECT u.model_id, COALESCE(p.name, '') AS provider_name, COUNT(*) AS requests,
              SUM(u.total_tokens) AS tokens, AVG(u.latency_ms) AS latency
       FROM ai_usage_logs u LEFT JOIN ai_providers p ON p.id = u.provider_id
       WHERE u.created_at >= datetime('now', ?) AND u.model_id IS NOT NULL
       GROUP BY u.model_id ORDER BY requests DESC LIMIT 20`
    )
    .bind(since)
    .all<{ model_id: string; provider_name: string; requests: number; tokens: number; latency: number | null }>();

  const daily = await db
    .prepare(
      `SELECT date(created_at) AS day, COUNT(*) AS requests,
              SUM(CASE WHEN status <> 'ok' THEN 1 ELSE 0 END) AS failures, SUM(total_tokens) AS tokens
       FROM ai_usage_logs WHERE created_at >= datetime('now', ?)
       GROUP BY date(created_at) ORDER BY day ASC`
    )
    .bind(since)
    .all<{ day: string; requests: number; failures: number; tokens: number }>();

  const availability = await db
    .prepare(
      `SELECT p.id AS provider_id, p.name AS provider_name,
              h.state, h.last_error,
              (SELECT COUNT(*) FROM ai_usage_logs u WHERE u.provider_id = p.id AND u.created_at >= datetime('now', ?)) AS requests,
              (SELECT COUNT(*) FROM ai_usage_logs u WHERE u.provider_id = p.id AND u.status = 'ok' AND u.created_at >= datetime('now', ?)) AS ok
       FROM ai_providers p LEFT JOIN ai_provider_health h ON h.provider_id = p.id AND h.model_id = '*'
       ORDER BY p.display_order ASC`
    )
    .bind(since, since)
    .all<{ provider_id: number; provider_name: string; state: string | null; last_error: string | null; requests: number; ok: number }>();

  return {
    totalRequests: totals?.total ?? 0,
    successful: totals?.ok ?? 0,
    failed: totals?.failed ?? 0,
    failovers: totals?.failovers ?? 0,
    tokens: {
      prompt: totals?.prompt ?? 0,
      completion: totals?.completion ?? 0,
      total: totals?.tokens ?? 0,
    },
    cost: {
      total: (totals?.priced ?? 0) > 0 ? Math.round((totals?.cost ?? 0) * 1_000_000) / 1_000_000 : null,
      currency: 'USD',
      pricedRequests: totals?.priced ?? 0,
    },
    avgLatencyMs: totals?.latency === null || totals?.latency === undefined ? null : Math.round(totals.latency),
    byProvider: (byProvider.results ?? []).map((row) => ({
      providerId: row.provider_id,
      providerName: row.provider_name,
      requests: row.requests,
      tokens: row.tokens ?? 0,
      failures: row.failures ?? 0,
      cost: row.priced > 0 ? Math.round(row.cost * 1_000_000) / 1_000_000 : null,
    })),
    byModel: (byModel.results ?? []).map((row) => ({
      modelId: row.model_id,
      providerName: row.provider_name,
      requests: row.requests,
      tokens: row.tokens ?? 0,
      avgLatency: row.latency === null ? null : Math.round(row.latency),
    })),
    daily: daily.results ?? [],
    availability: (availability.results ?? []).map((row) => ({
      providerId: row.provider_id,
      providerName: row.provider_name,
      successRate: row.requests > 0 ? Math.round((row.ok / row.requests) * 1000) / 10 : null,
      state: row.state ?? 'closed',
      lastError: row.last_error,
    })),
  };
}
