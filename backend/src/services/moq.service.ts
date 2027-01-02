import type { Bindings } from '../types/env';
import { signClaims, verifyClaims } from '../utils/crypto';
import { getSessionBySlug } from './session.service';

/**
 * MoQ grants: the relay asks this Worker (`POST /api/moq/auth`) what a session may do.
 *
 * The client presents a short-lived HS256 token minted by `/api/sessions/:slug/moq-token`;
 * the grant mirrors its claims as absolute path prefixes, so a participant can publish only
 * under their own identity and subscribe only inside their room.
 */

const TOKEN_AUDIENCE = 'alwah-moq';
const DEFAULT_TTL_SECONDS = 60 * 60 * 2;
const IDENTITY_PATTERN = /^[a-z0-9_-]{1,32}$/;

export interface MoqConfig {
  enabled: boolean;
  relay: string | null;
  certHash: string | null;
}

export interface MoqTokenResult {
  relay: string;
  certHash: string | null;
  room: string;
  identity: string;
  role: string;
  displayName: string;
  token: string;
  expiresAt: number;
}

export interface MoqAuthRequest {
  event?: string;
  token?: { kind?: number; value?: string };
  query?: string;
}

export interface MoqGrant {
  publish: string[];
  subscribe: string[];
}

export function moqConfig(env: Bindings): MoqConfig {
  const relay = env.MOQ_RELAY_URL?.trim() ?? '';
  return {
    enabled: relay.length > 0,
    relay: relay.length > 0 ? relay : null,
    certHash: env.MOQ_CERT_HASH?.trim() || null,
  };
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]', '0.0.0.0']);

/**
 * A relay bound to loopback is only reachable from the machine running the app. Handing that
 * URL to a remote browser makes it dial its own localhost, so the client would stall on MoQ
 * before falling back to WebRTC. Report the relay as disabled instead.
 */
export function relayReachableFrom(relay: string | null, requestHost: string | null | undefined): boolean {
  if (!relay) return false;
  let relayHost: string;
  try {
    relayHost = new URL(relay).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (!LOOPBACK_HOSTS.has(relayHost)) return true;
  const host = (requestHost ?? '').split(':')[0]?.toLowerCase() ?? '';
  return LOOPBACK_HOSTS.has(host);
}

export function moqRoom(slug: string): string {
  return `alwah/${slug}`;
}

/** A path segment the relay accepts; anything else would escape the room prefix. */
export function sanitizeIdentity(raw: string | undefined): string | null {
  const identity = (raw ?? '').trim().toLowerCase();
  return IDENTITY_PATTERN.test(identity) ? identity : null;
}

function tokenSecret(env: Bindings): string {
  return env.MOQ_TOKEN_SECRET?.trim() || env.JWT_SECRET;
}

export async function issueMoqToken(
  env: Bindings,
  input: { slug: string; identity: string; role: string; displayName: string; ttlSeconds?: number }
): Promise<MoqTokenResult> {
  const config = moqConfig(env);
  if (!config.enabled || !config.relay) {
    throw new Error('MOQ_RELAY_URL is not configured');
  }
  if (!IDENTITY_PATTERN.test(input.identity)) {
    throw new Error('invalid identity');
  }

  const now = Math.floor(Date.now() / 1000);
  const ttl = input.ttlSeconds ?? Number(env.MOQ_TOKEN_TTL_SECONDS ?? DEFAULT_TTL_SECONDS);
  const expiresAt = now + (Number.isFinite(ttl) && ttl > 0 ? ttl : DEFAULT_TTL_SECONDS);
  const room = moqRoom(input.slug);

  const token = await signClaims(
    {
      aud: TOKEN_AUDIENCE,
      sid: input.slug,
      role: input.role,
      name: input.displayName,
      publish: `${room}/${input.identity}`,
      subscribe: room,
      iat: now,
      exp: expiresAt,
      jti: crypto.randomUUID(),
    },
    tokenSecret(env)
  );

  return {
    relay: config.relay,
    certHash: config.certHash,
    room,
    identity: input.identity,
    role: input.role,
    displayName: input.displayName,
    token,
    expiresAt,
  };
}

function decodeTokenValue(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((value.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Answer one relay auth event. Returns `null` to refuse the session.
 *
 * `end` is informational, so it answers with an empty grant instead of a refusal.
 */
export async function authorizeMoqSession(
  env: Bindings,
  request: MoqAuthRequest
): Promise<MoqGrant | null> {
  const empty: MoqGrant = { publish: [], subscribe: [] };
  if (request.event === 'end') return empty;

  const token = decodeTokenValue(request.token?.value);
  if (!token) return null;

  const claims = await verifyClaims(token, tokenSecret(env));
  if (!claims || claims.aud !== TOKEN_AUDIENCE) return null;

  const publish = typeof claims.publish === 'string' ? claims.publish : '';
  const subscribe = typeof claims.subscribe === 'string' ? claims.subscribe : '';
  const slug = typeof claims.sid === 'string' ? claims.sid : '';
  if (!publish || !subscribe || !slug) return null;
  if (publish !== `${moqRoom(slug)}/${publish.split('/').pop()}`) return null;

  const session = await getSessionBySlug(env.DB, slug).catch(() => null);
  if (!session) return null;
  if (Number((session as { is_active?: number }).is_active ?? 1) !== 1) return null;

  return { publish: [publish], subscribe: [subscribe] };
}
