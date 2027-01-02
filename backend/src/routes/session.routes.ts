import { Hono } from 'hono';
import {
  createSessionController,
  getSessionController,
  inviteSessionController,
  listSessionsController,
  toggleSessionController,
} from '../controllers/session.controller';
import { optionalAuth, requireAuth } from '../middlewares/auth';
import { apiRateLimit } from '../middlewares/rateLimit';
import { requireRole } from '../middlewares/rbac';
import { issueMoqToken, moqConfig, relayReachableFrom, sanitizeIdentity } from '../services/moq.service';
import { getSessionBySlug } from '../services/session.service';
import type { Bindings, Variables } from '../types/env';
import { logAudit } from '../utils/audit';
import { AppError, ok } from '../utils/response';

export const sessionRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

const MODERATOR_ONLY_SIGNALS = new Set([
  'end-session',
  'admit',
  'deny',
  'kick',
  'mute-all',
  'toggle-peer-mic',
  'lock-peer-mic',
  'toggle-peer-cam',
  'wb-policy',
]);

const MODERATOR_ONLY_WB_SUBKINDS = new Set(['wb-open', 'wb-clear', 'wb-undo', 'wb-theme', 'wb-policy']);

interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

// Per-isolate caches to cut D1 reads and TURN API calls under heavy load
const validSlugCache = new Map<string, number>();
let cachedIceServers: { expiresAt: number; servers: IceServerConfig[]; turnEnabled: boolean } | null = null;

async function verifyRoomExists(db: D1Database, slug: string): Promise<boolean> {
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) return false;
  const now = Date.now();
  const cachedUntil = validSlugCache.get(slug);
  if (cachedUntil && cachedUntil > now) return true;
  const row = await db
    .prepare('SELECT id FROM online_sessions WHERE room_slug = ? LIMIT 1')
    .bind(slug)
    .first<{ id: number }>();
  if (row) {
    if (validSlugCache.size > 500) validSlugCache.clear();
    validSlugCache.set(slug, now + 60_000);
    return true;
  }
  return false;
}

async function fetchCloudflareSfu(
  url: string,
  init: RequestInit,
  retries = 1
): Promise<{ status: number; data: Record<string, unknown> }> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10_000);
      try {
        const resp = await fetch(url, { ...init, signal: controller.signal });
        const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
        if (resp.ok || (resp.status >= 400 && resp.status < 500)) {
          return { status: resp.ok ? 200 : resp.status, data };
        }
        lastErr = new Error(`SFU HTTP ${resp.status}`);
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        return { status: 502, data };
      } finally {
        clearTimeout(timeoutId);
      }
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }
    }
  }
  console.error('SFU proxy failed:', lastErr instanceof Error ? lastErr.message : String(lastErr));
  return { status: 502, data: { errorCode: 'sfu_upstream_timeout', errorDescription: 'SFU request timed out' } };
}

const DEFAULT_STUN_SERVERS: IceServerConfig[] = [
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:443'] },
  { urls: 'stun:stun.l.google.com:19302' },
];

async function getIceServers(env: Bindings): Promise<{ iceServers: IceServerConfig[]; turnEnabled: boolean }> {
  const now = Date.now();
  if (cachedIceServers && cachedIceServers.expiresAt > now) {
    return { iceServers: cachedIceServers.servers, turnEnabled: cachedIceServers.turnEnabled };
  }

  if (env.TURN_KEY_ID && env.TURN_KEY_API_TOKEN) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 6_000);
      try {
        const resp = await fetch(
          `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.TURN_KEY_ID)}/credentials/generate-ice-servers`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ ttl: 7200 }),
            signal: controller.signal,
          }
        );
        if (resp.ok) {
          const data = (await resp.json()) as { iceServers?: IceServerConfig[] };
          if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
            cachedIceServers = {
              expiresAt: now + 20 * 60 * 1000,
              servers: data.iceServers,
              turnEnabled: true,
            };
            return { iceServers: data.iceServers, turnEnabled: true };
          }
        }
      } finally {
        clearTimeout(t);
      }
    } catch (err) {
      console.error('TURN credential generation failed:', err instanceof Error ? err.message : String(err));
    }
  }

  cachedIceServers = {
    expiresAt: now + 2 * 60 * 1000,
    servers: DEFAULT_STUN_SERVERS,
    turnEnabled: false,
  };
  return { iceServers: DEFAULT_STUN_SERVERS, turnEnabled: false };
}

sessionRoutes.get('/', requireAuth(), listSessionsController);
sessionRoutes.get('/:slug', optionalAuth(), getSessionController);
sessionRoutes.post('/', requireAuth(), requireRole('teacher', 'admin'), async (c) => {
  const res = await createSessionController(c);
  const user = c.get('user');
  void logAudit(c.env.DB, user, 'CREATE_SESSION', 'online_sessions', '', 'Created new live session');
  return res;
});
sessionRoutes.post('/:slug/invite', requireAuth(), requireRole('teacher', 'admin'), inviteSessionController);

/**
 * Hand a signed-in participant a short-lived MoQ grant for this room.
 *
 * Guests are deliberately excluded: the relay grants access at connect time, so there is no
 * equivalent of the WebRTC lobby where a teacher admits them. They keep using WebRTC.
 */
sessionRoutes.post(
  '/:slug/moq-token',
  apiRateLimit({ bucket: 'moq-token', max: 40, windowMs: 60_000 }),
  requireAuth(),
  async (c) => {
    const slug = c.req.param('slug');
    const config = moqConfig(c.env);
    if (!config.enabled || !relayReachableFrom(config.relay, c.req.header('host'))) {
      return ok(c, { enabled: false, relay: null, certHash: null });
    }

    const session = await getSessionBySlug(c.env.DB, slug);
    if (Number((session as { is_active?: number }).is_active ?? 1) !== 1) {
      throw new AppError('الحلقة غير نشطة حالياً', 409, 'SESSION_INACTIVE');
    }

    const body = (await c.req.json().catch(() => ({}))) as { identity?: string };
    const user = c.get('user');
    const identity = sanitizeIdentity(body.identity) ?? `u${user.id}`;

    const token = await issueMoqToken(c.env, {
      slug,
      identity,
      role: user.role,
      displayName: user.name.slice(0, 60),
    });
    void c.env.DB.prepare(
      `UPDATE online_sessions SET transport = 'moq', moq_room = ?
       WHERE room_slug = ? AND (transport != 'moq' OR moq_room IS NULL)`
    )
      .bind(token.room, slug)
      .run()
      .catch(() => undefined);
    return ok(c, { enabled: true, ...token });
  }
);
sessionRoutes.patch('/:id/toggle', requireAuth(), requireRole('teacher', 'admin'), async (c) => {
  const res = await toggleSessionController(c);
  const user = c.get('user');
  void logAudit(c.env.DB, user, 'TOGGLE_SESSION', 'online_sessions', c.req.param('id'), 'Toggled session active state');
  return res;
});
sessionRoutes.delete('/:id', requireAuth(), requireRole('teacher', 'admin'), async (c) => {
  const user = c.get('user');
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) throw new AppError('معرف الجلسة غير صالح', 400, 'INVALID_ID');
  const row = await c.env.DB.prepare('SELECT id, teacher_id, title FROM online_sessions WHERE id = ?')
    .bind(id)
    .first<{ id: number; teacher_id: number | null; title: string }>();
  if (!row) throw new AppError('الحلقة غير موجودة', 404, 'SESSION_NOT_FOUND');
  if (user.role !== 'admin' && row.teacher_id !== user.id) {
    throw new AppError('لا تملك صلاحية حذف هذه الغرفة', 403, 'FORBIDDEN');
  }
  await c.env.DB.prepare('DELETE FROM session_invitations WHERE session_id = ?').bind(id).run().catch(() => {});
  await c.env.DB.prepare('DELETE FROM online_sessions WHERE id = ?').bind(id).run();
  void logAudit(c.env.DB, user, 'DELETE_SESSION', 'online_sessions', id, `Deleted session: ${row.title}`);
  return ok(c, { deleted: true });
});

// Durable Object WebSocket Signaling — Zero D1 polling, sub-50ms latency, scales to hundreds of users
sessionRoutes.get('/:slug/rtc/ws', optionalAuth(), async (c) => {
  if (!c.env.ROOM_HUB) {
    return ok(c, { error: 'WebSocket hub not configured' }, 501);
  }
  const slug = c.req.param('slug');
  if (!(await verifyRoomExists(c.env.DB, slug))) {
    return ok(c, { error: 'Session not found' }, 404);
  }
  const upgradeHeader = c.req.header('Upgrade');
  if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
    return c.text('Expected Upgrade: websocket', 426);
  }
  const user = c.get('user');
  const peerId = (c.req.query('peerId') || '').trim().slice(0, 64);
  const clientId = (c.req.query('clientId') || '').trim().slice(0, 64);
  const guestName = (c.req.query('guestName') || '').trim().slice(0, 60);
  const displayName = user?.name || guestName || 'ضيف';
  const role = user?.role || 'guest';

  const stub = c.env.ROOM_HUB.get(c.env.ROOM_HUB.idFromName(slug));
  const doUrl = new URL('https://room-hub.internal/ws');
  doUrl.searchParams.set('peerId', peerId);
  doUrl.searchParams.set('clientId', clientId);

  return stub.fetch(doUrl.toString(), {
    headers: {
      Upgrade: 'websocket',
      'x-alwah-role': role,
      'x-alwah-name': encodeURIComponent(displayName),
      'x-alwah-uid': user ? String(user.id) : '',
    },
  });
});

// RTC Config & Short-Lived Cloudflare TURN Credentials
sessionRoutes.get('/:slug/rtc/config', optionalAuth(), (c) => {
  const sfuEnabled = Boolean(c.env.CF_CALLS_APP_ID && c.env.CF_CALLS_APP_SECRET);
  const turnEnabled = Boolean(c.env.TURN_KEY_ID && c.env.TURN_KEY_API_TOKEN);
  const wsEnabled = Boolean(c.env.ROOM_HUB);
  return ok(c, { mode: sfuEnabled ? 'sfu' : 'mesh', sfuEnabled, turnEnabled, wsEnabled });
});

sessionRoutes.get(
  '/:slug/rtc/ice',
  apiRateLimit({ bucket: 'rtc-ice', max: 30, windowMs: 60_000 }),
  optionalAuth(),
  async (c) => {
    const slug = c.req.param('slug');
    if (!(await verifyRoomExists(c.env.DB, slug))) {
      return ok(c, { iceServers: DEFAULT_STUN_SERVERS, turnEnabled: false }, 404);
    }
    const result = await getIceServers(c.env);
    return ok(c, result);
  }
);

// D1 Signaling Fallback (used only if WebSocket fails / blocked by proxy)
sessionRoutes.post(
  '/:slug/rtc/signal',
  apiRateLimit({ bucket: 'rtc-sig', max: 180, windowMs: 60_000 }),
  optionalAuth(),
  async (c) => {
    const user = c.get('user');
    const slug = c.req.param('slug');
    if (!(await verifyRoomExists(c.env.DB, slug))) {
      return ok(c, { sent: false, error: 'Session not found' }, 404);
    }
    const body = (await c.req.json().catch(() => ({}))) as {
      peerId?: string;
      guestName?: string;
      targetPeer?: string | null;
      kind?: string;
      payload?: unknown;
    };
    if (!body.peerId || !body.kind) {
      return ok(c, { sent: false }, 400);
    }
    const peerName = user?.name || body.guestName?.trim().slice(0, 60) || 'ضيف';
    const peerRole = user?.role || 'guest';
    const isMod = peerRole === 'admin' || peerRole === 'teacher';

    // Server-side RBAC enforcement for control signals
    if (MODERATOR_ONLY_SIGNALS.has(body.kind) && !isMod) {
      return ok(c, { sent: false, error: 'Moderator role required' }, 403);
    }

    const payloadObj =
      body.payload && typeof body.payload === 'object' ? (body.payload as Record<string, unknown>) : null;
    if (body.kind === 'whiteboard') {
      const subKind = typeof payloadObj?.kind === 'string' ? payloadObj.kind : '';
      if (MODERATOR_ONLY_WB_SUBKINDS.has(subKind) && !isMod) {
        return ok(c, { sent: false, error: 'Whiteboard control is teacher-only' }, 403);
      }
    }

    const now = Date.now();
    const clientId = typeof payloadObj?.clientId === 'string' ? payloadObj.clientId : null;

    if (body.kind === 'leave') {
      await c.env.DB.prepare(
        `DELETE FROM session_rtc_signals
         WHERE room_slug = ? AND peer_id = ? AND kind IN ('join', 'join-request', 'sfu-publish', 'heartbeat')`
      )
        .bind(slug, body.peerId)
        .run()
        .catch(() => {});
    } else if (body.kind === 'heartbeat') {
      await c.env.DB.prepare(
        `DELETE FROM session_rtc_signals
         WHERE room_slug = ? AND peer_id = ? AND kind = 'heartbeat'`
      )
        .bind(slug, body.peerId)
        .run()
        .catch(() => {});
    } else if ((body.kind === 'join' || body.kind === 'join-request') && clientId) {
      await c.env.DB.prepare(
        `DELETE FROM session_rtc_signals
         WHERE room_slug = ? AND peer_id != ?
           AND kind IN ('join', 'join-request', 'sfu-publish', 'heartbeat')
           AND json_valid(payload) AND json_extract(payload, '$.clientId') = ?`
      )
        .bind(slug, body.peerId, clientId)
        .run()
        .catch(() => {});
    }

    // Room-scoped rare cleanup (0.5%) so D1 isn't locked by full-table deletes during live classes
    if (Math.random() < 0.005) {
      const cutoff = now - 2 * 60 * 60 * 1000;
      await c.env.DB.prepare('DELETE FROM session_rtc_signals WHERE room_slug = ? AND created_at < ?')
        .bind(slug, cutoff)
        .run()
        .catch(() => {});
    }

    const res = await c.env.DB.prepare(
      `INSERT INTO session_rtc_signals (room_slug, peer_id, peer_name, role, target_peer, kind, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        slug,
        body.peerId.slice(0, 64),
        peerName,
        peerRole,
        body.targetPeer ? String(body.targetPeer).slice(0, 64) : null,
        body.kind.slice(0, 40),
        body.payload !== undefined ? JSON.stringify(body.payload).slice(0, 32_000) : null,
        now
      )
      .run();

    return ok(c, { id: res.meta.last_row_id });
  }
);

sessionRoutes.get(
  '/:slug/rtc/poll',
  apiRateLimit({ bucket: 'rtc-poll', max: 120, windowMs: 60_000 }),
  optionalAuth(),
  async (c) => {
    const slug = c.req.param('slug');
    if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
      return ok(c, { signals: [], latestId: 0 }, 400);
    }
    const peerId = c.req.query('peerId') ?? '';
    const afterId = Number(c.req.query('afterId') ?? 0) || 0;
    const now = Date.now();
    const recentJoinCutoff = now - 120_000;
    const recentHeartbeatCutoff = now - 45_000;

    const [res, maxRow] = await Promise.all([
      c.env.DB.prepare(
        `SELECT id, peer_id, peer_name, role, target_peer, kind, payload, created_at
         FROM session_rtc_signals
         WHERE room_slug = ? AND id > ? AND peer_id != ? AND (target_peer IS NULL OR target_peer = ?)
           AND (kind != 'join' OR created_at > ?)
           AND (kind != 'join-request' OR created_at > ?)
           AND (kind != 'heartbeat' OR created_at > ?)
         ORDER BY id ASC
         LIMIT 200`
      )
        .bind(slug, afterId, peerId, peerId, recentJoinCutoff, recentJoinCutoff, recentHeartbeatCutoff)
        .all<{
          id: number;
          peer_id: string;
          peer_name: string;
          role: string;
          target_peer: string | null;
          kind: string;
          payload: string | null;
          created_at: number;
        }>(),
      afterId === 0
        ? c.env.DB.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM session_rtc_signals WHERE room_slug = ?')
            .bind(slug)
            .first<{ max_id: number }>()
        : Promise.resolve(null),
    ]);

    let latestId = afterId;
    for (const row of res.results) {
      if (row.id > latestId) latestId = row.id;
    }
    if (maxRow && maxRow.max_id > latestId && res.results.length === 0) {
      latestId = maxRow.max_id;
    }

    return ok(c, { signals: res.results, latestId });
  }
);

// Cloudflare Realtime (Calls) SFU Proxy — Scales to 50+ participants (1 connection per user)
sessionRoutes.post(
  '/:slug/rtc/sfu/session',
  apiRateLimit({ bucket: 'sfu-sess', max: 20, windowMs: 60_000 }),
  optionalAuth(),
  async (c) => {
    const appId = c.env.CF_CALLS_APP_ID;
    const appSecret = c.env.CF_CALLS_APP_SECRET;
    if (!appId || !appSecret) {
      return ok(c, { error: 'Cloudflare Calls SFU is not configured' }, 501);
    }
    const slug = c.req.param('slug');
    if (!(await verifyRoomExists(c.env.DB, slug))) {
      return ok(c, { error: 'Session not found' }, 404);
    }
    const { status, data } = await fetchCloudflareSfu(
      `https://rtc.live.cloudflare.com/v1/apps/${appId}/sessions/new`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${appSecret}` },
      }
    );
    return ok(c, data, status as 200 | 400 | 404 | 502);
  }
);

sessionRoutes.post(
  '/:slug/rtc/sfu/tracks',
  apiRateLimit({ bucket: 'sfu-tracks', max: 90, windowMs: 60_000 }),
  optionalAuth(),
  async (c) => {
    const appId = c.env.CF_CALLS_APP_ID;
    const appSecret = c.env.CF_CALLS_APP_SECRET;
    if (!appId || !appSecret) {
      return ok(c, { error: 'Cloudflare Calls SFU is not configured' }, 501);
    }
    const slug = c.req.param('slug');
    if (!(await verifyRoomExists(c.env.DB, slug))) {
      return ok(c, { error: 'Session not found' }, 404);
    }
    const body = (await c.req.json().catch(() => ({}))) as {
      sfuSessionId?: string;
      sessionDescription?: unknown;
      tracks?: unknown[];
    };
    if (!body.sfuSessionId) {
      return ok(c, { error: 'sfuSessionId required' }, 400);
    }
    const { status, data } = await fetchCloudflareSfu(
      `https://rtc.live.cloudflare.com/v1/apps/${appId}/sessions/${encodeURIComponent(body.sfuSessionId)}/tracks/new`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${appSecret}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...(body.sessionDescription ? { sessionDescription: body.sessionDescription } : {}),
          tracks: body.tracks ?? [],
        }),
      }
    );
    return ok(c, data, status as 200 | 400 | 404 | 502);
  }
);

sessionRoutes.put(
  '/:slug/rtc/sfu/renegotiate',
  apiRateLimit({ bucket: 'sfu-reneg', max: 90, windowMs: 60_000 }),
  optionalAuth(),
  async (c) => {
    const appId = c.env.CF_CALLS_APP_ID;
    const appSecret = c.env.CF_CALLS_APP_SECRET;
    if (!appId || !appSecret) {
      return ok(c, { error: 'Cloudflare Calls SFU is not configured' }, 501);
    }
    const slug = c.req.param('slug');
    if (!(await verifyRoomExists(c.env.DB, slug))) {
      return ok(c, { error: 'Session not found' }, 404);
    }
    const body = (await c.req.json().catch(() => ({}))) as {
      sfuSessionId?: string;
      sessionDescription?: unknown;
    };
    if (!body.sfuSessionId || !body.sessionDescription) {
      return ok(c, { error: 'sfuSessionId and sessionDescription required' }, 400);
    }
    const { status, data } = await fetchCloudflareSfu(
      `https://rtc.live.cloudflare.com/v1/apps/${appId}/sessions/${encodeURIComponent(body.sfuSessionId)}/renegotiate`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${appSecret}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ sessionDescription: body.sessionDescription }),
      }
    );
    return ok(c, data, status as 200 | 400 | 404 | 502);
  }
);
