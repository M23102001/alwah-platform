import type { MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import type { Bindings, UserRole, Variables } from '../types/env';
import { verifyJwt } from '../utils/crypto';
import { fail } from '../utils/response';

export const AUTH_COOKIE_NAME = 'alwah_token';

interface DbUserRow {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
  is_active: number;
}

export function requireAuth(): MiddlewareHandler<{ Bindings: Bindings; Variables: Variables }> {
  return async (c, next) => {
    const secret = c.env.JWT_SECRET;
    if (!secret) {
      return fail(c, 'إعدادات الأمان غير مكتملة على الخادم', 500, 'SERVER_MISCONFIGURED');
    }

    const token = getCookie(c, AUTH_COOKIE_NAME);
    if (!token) {
      return fail(c, 'يجب تسجيل الدخول أولاً', 401, 'UNAUTHORIZED');
    }

    const payload = await verifyJwt(token, secret);
    if (!payload) {
      return fail(c, 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً', 401, 'INVALID_TOKEN');
    }

    const userRow = await c.env.DB.prepare(
      'SELECT id, name, phone, email, role, is_active FROM users WHERE id = ?'
    )
      .bind(payload.sub)
      .first<DbUserRow>();

    if (!userRow || userRow.is_active !== 1) {
      return fail(c, 'الحساب غير موجود أو موقوف', 401, 'ACCOUNT_INACTIVE');
    }

    let studentId: number | undefined;
    if (userRow.role === 'student') {
      const studentRow = await c.env.DB.prepare('SELECT id FROM students WHERE user_id = ?')
        .bind(userRow.id)
        .first<{ id: number }>();
      studentId = studentRow?.id;
    }

    c.set('user', {
      id: userRow.id,
      name: userRow.name,
      phone: userRow.phone,
      email: userRow.email,
      role: userRow.role,
      studentId,
    });

    return next();
  };
}

export function optionalAuth(): MiddlewareHandler<{ Bindings: Bindings; Variables: Variables }> {
  return async (c, next) => {
    const secret = c.env.JWT_SECRET;
    const token = getCookie(c, AUTH_COOKIE_NAME);
    if (!secret || !token) {
      return next();
    }

    const payload = await verifyJwt(token, secret).catch(() => null);
    if (!payload) {
      return next();
    }

    const userRow = await c.env.DB.prepare(
      'SELECT id, name, phone, email, role, is_active FROM users WHERE id = ?'
    )
      .bind(payload.sub)
      .first<DbUserRow>();

    if (!userRow || userRow.is_active !== 1) {
      return next();
    }

    let studentId: number | undefined;
    if (userRow.role === 'student') {
      const studentRow = await c.env.DB.prepare('SELECT id FROM students WHERE user_id = ?')
        .bind(userRow.id)
        .first<{ id: number }>();
      studentId = studentRow?.id;
    }

    c.set('user', {
      id: userRow.id,
      name: userRow.name,
      phone: userRow.phone,
      email: userRow.email,
      role: userRow.role,
      studentId,
    });

    return next();
  };
}
