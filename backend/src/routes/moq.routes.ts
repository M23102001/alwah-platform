import { Hono } from 'hono';
import { apiRateLimit } from '../middlewares/rateLimit';
import { authorizeMoqSession, moqConfig, relayReachableFrom, type MoqAuthRequest } from '../services/moq.service';
import type { Bindings, Variables } from '../types/env';
import { ok } from '../utils/response';

/**
 * Relay-facing auth endpoint (`--auth-url` in the relay config).
 *
 * The relay POSTs one JSON body per session event and reads a grant back; an empty or
 * non-200 answer refuses the session. It is called server-to-server, so it carries no
 * Alwah session — the MoQ grant token in the request is the credential.
 */
export const moqRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

moqRoutes.post('/auth', apiRateLimit({ bucket: 'moq-auth', max: 240, windowMs: 60_000 }), async (c) => {
  const body = (await c.req.json().catch(() => null)) as MoqAuthRequest | null;
  if (!body) {
    return c.json({ publish: [], subscribe: [] }, 400);
  }

  const grant = await authorizeMoqSession(c.env, body);
  if (!grant) {
    return c.json({ publish: [], subscribe: [] }, 401);
  }
  return c.json(grant);
});

/** Health probe for the client's transport negotiation. */
moqRoutes.get('/config', (c) => {
  const config = moqConfig(c.env);
  const enabled = config.enabled && relayReachableFrom(config.relay, c.req.header('host'));
  return ok(c, {
    enabled,
    relay: enabled ? config.relay : null,
    certHash: enabled ? config.certHash : null,
  });
});
