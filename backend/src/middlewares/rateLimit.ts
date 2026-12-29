import type { MiddlewareHandler } from 'hono';
import type { Bindings, Variables } from '../types/env';
import { fail } from '../utils/response';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const loginAttempts = new Map<string, RateLimitEntry>();
const WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS = 15;
const MAX_MAP_ENTRIES = 2000;

function pruneExpired(now: number) {
  if (loginAttempts.size <= MAX_MAP_ENTRIES) return;
  for (const [key, entry] of loginAttempts.entries()) {
    if (entry.resetAt <= now) {
      loginAttempts.delete(key);
    }
  }
}

export function apiRateLimit(opts: { windowMs?: number; max?: number; bucket?: string } = {}): MiddlewareHandler<{ Bindings: Bindings; Variables: Variables }> {
  const windowMs = opts.windowMs ?? 60 * 1000;
  const max = opts.max ?? 120;
  const bucket = opts.bucket ?? 'api';
  return async (c, next) => {
    const ip =
      c.req.header('cf-connecting-ip') ??
      c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
      'unknown';
    const key = `${bucket}:${ip}`;
    const now = Date.now();
    pruneExpired(now);
    const existing = loginAttempts.get(key);
    if (!existing || existing.resetAt <= now) {
      loginAttempts.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (existing.count >= max) {
      const retryAfterSec = Math.ceil((existing.resetAt - now) / 1000);
      c.header('Retry-After', String(retryAfterSec));
      return fail(c, 'تم إرسال طلبات كثيرة جداً، يرجى الانتظار قليلاً.', 429, 'RATE_LIMITED');
    }
    existing.count += 1;
    return next();
  };
}

export function loginRateLimit(): MiddlewareHandler<{ Bindings: Bindings; Variables: Variables }> {
  return async (c, next) => {
    const ip =
      c.req.header('cf-connecting-ip') ??
      c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
      'unknown';

    const now = Date.now();
    pruneExpired(now);
    const existing = loginAttempts.get(ip);

    if (!existing || existing.resetAt <= now) {
      loginAttempts.set(ip, { count: 1, resetAt: now + WINDOW_MS });
      return next();
    }

    if (existing.count >= MAX_ATTEMPTS) {
      const retryAfterSec = Math.ceil((existing.resetAt - now) / 1000);
      c.header('Retry-After', String(retryAfterSec));
      return fail(
        c,
        'تم تجاوز الحد المسموح لمحاولات تسجيل الدخول. يرجى المحاولة بعد قليل.',
        429,
        'RATE_LIMITED'
      );
    }

    existing.count += 1;
    return next();
  };
}
