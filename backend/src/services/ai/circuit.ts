import type { FailureType } from './types';

export const FAILURE_THRESHOLD = 3;
export const OPEN_MS = 60_000;

export interface BreakerState {
  state: 'closed' | 'open' | 'half_open';
  consecutiveFailures: number;
  nextProbeAt: number | null;
}

export async function loadBreakers(db: D1Database, providerIds: number[]): Promise<Map<number, BreakerState>> {
  const map = new Map<number, BreakerState>();
  if (providerIds.length === 0) return map;
  const placeholders = providerIds.map(() => '?').join(',');
  const rows = await db
    .prepare(
      `SELECT provider_id, model_id, state, consecutive_failures, next_probe_at
       FROM ai_provider_health WHERE model_id = '*' AND provider_id IN (${placeholders})`
    )
    .bind(...providerIds)
    .all<{ provider_id: number; state: string; consecutive_failures: number; next_probe_at: string | null }>();
  for (const row of rows.results ?? []) {
    map.set(row.provider_id, {
      state: (row.state as BreakerState['state']) ?? 'closed',
      consecutiveFailures: row.consecutive_failures ?? 0,
      nextProbeAt: row.next_probe_at ? Date.parse(row.next_probe_at) : null,
    });
  }
  return map;
}

/** An open breaker only blocks until its probe time, then one request is allowed through. */
export function isBreakerBlocking(state: BreakerState | undefined, now = Date.now()): boolean {
  if (!state) return false;
  if (state.state !== 'open') return false;
  return state.nextProbeAt !== null && state.nextProbeAt > now;
}

export async function recordBreakerFailure(
  db: D1Database,
  providerId: number,
  failureType: FailureType,
  message: string
): Promise<BreakerState> {
  const current = await db
    .prepare(`SELECT consecutive_failures FROM ai_provider_health WHERE provider_id = ? AND model_id = '*'`)
    .bind(providerId)
    .first<{ consecutive_failures: number }>();
  const failures = (current?.consecutive_failures ?? 0) + 1;
  const shouldOpen = failures >= FAILURE_THRESHOLD;
  const nextProbe = shouldOpen ? new Date(Date.now() + OPEN_MS).toISOString() : null;

  await db
    .prepare(
      `INSERT INTO ai_provider_health (provider_id, model_id, state, consecutive_failures, opened_at, next_probe_at,
         last_error, last_failure_type, updated_at)
       VALUES (?, '*', ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(provider_id, model_id) DO UPDATE SET
         state = excluded.state, consecutive_failures = excluded.consecutive_failures,
         opened_at = CASE WHEN excluded.state = 'open' THEN CURRENT_TIMESTAMP ELSE opened_at END,
         next_probe_at = excluded.next_probe_at, last_error = excluded.last_error,
         last_failure_type = excluded.last_failure_type, updated_at = CURRENT_TIMESTAMP`
    )
    .bind(
      providerId,
      shouldOpen ? 'open' : 'closed',
      failures,
      shouldOpen ? new Date().toISOString() : null,
      nextProbe,
      message.slice(0, 300),
      failureType
    )
    .run();

  return { state: shouldOpen ? 'open' : 'closed', consecutiveFailures: failures, nextProbeAt: nextProbe ? Date.parse(nextProbe) : null };
}

export async function recordBreakerSuccess(db: D1Database, providerId: number): Promise<void> {
  await db
    .prepare(
      `INSERT INTO ai_provider_health (provider_id, model_id, state, consecutive_failures, updated_at)
       VALUES (?, '*', 'closed', 0, CURRENT_TIMESTAMP)
       ON CONFLICT(provider_id, model_id) DO UPDATE SET
         state = 'closed', consecutive_failures = 0, next_probe_at = NULL, opened_at = NULL, updated_at = CURRENT_TIMESTAMP`
    )
    .bind(providerId)
    .run();
}
