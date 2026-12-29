import type { MiddlewareHandler } from 'hono';
import { cors } from 'hono/cors';
import type { Bindings, Variables } from '../types/env';

export function securityHeaders(): MiddlewareHandler<{ Bindings: Bindings; Variables: Variables }> {
  return async (c, next) => {
    await next();
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('X-Frame-Options', 'DENY');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    c.header('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
    c.header(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://meet.mayfirst.org https://jitsi.member.fsf.org https://meet.guifi.net https://framatalk.org https://jitsi.riot.im https://meet.jit.si https://accounts.google.com; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://*.googleusercontent.com; frame-src 'self' https://meet.mayfirst.org https://jitsi.member.fsf.org https://meet.guifi.net https://framatalk.org https://jitsi.riot.im https://meet.jit.si https://accounts.google.com; connect-src 'self' wss: https://cdn.jsdelivr.net https://storage.googleapis.com https://accounts.google.com;"
    );
  };
}

export function strictCors(): MiddlewareHandler<{ Bindings: Bindings; Variables: Variables }> {
  return cors({
    origin: (origin, c) => {
      const requestOrigin = new URL(c.req.url).origin;
      const rawAllowed = c.env.ALLOWED_ORIGINS ?? 'http://localhost:5173';
      const allowedList = rawAllowed
        .split(',')
        .map((item: string) => item.trim())
        .filter(Boolean);
      if (!origin) return requestOrigin;
      if (origin === requestOrigin || allowedList.includes(origin)) return origin;
      return '';
    },
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    maxAge: 86400,
  });
}
