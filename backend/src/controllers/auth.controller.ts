import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { AUTH_COOKIE_NAME } from '../middlewares/auth';
import {
  authenticateUser,
  authenticateWithGoogle,
  registerStudentAccount,
} from '../services/auth.service';
import { notifyStudentRegistration } from '../services/whatsapp.service';
import type { AppContext, UserRole } from '../types/env';
import { verifyJwt } from '../utils/crypto';
import { AppError, ok } from '../utils/response';
import { googleAuthSchema, loginSchema, registerStudentSchema } from '../validators/auth';

function setSessionCookie(c: AppContext, token: string) {
  const isSecure = c.req.url.startsWith('https://');
  setCookie(c, AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'Strict',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function loginController(c: AppContext) {
  const secret = c.env.JWT_SECRET;
  if (!secret) {
    throw new AppError('إعدادات الأمان غير مكتملة على الخادم', 500, 'SERVER_MISCONFIGURED');
  }

  const body = await c.req.json();
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }

  const { token, user } = await authenticateUser(
    c.env.DB,
    secret,
    parsed.data.phone,
    parsed.data.password
  );
  setSessionCookie(c, token);
  return ok(c, { user });
}

export async function registerController(c: AppContext) {
  const secret = c.env.JWT_SECRET;
  if (!secret) {
    throw new AppError('إعدادات الأمان غير مكتملة على الخادم', 500, 'SERVER_MISCONFIGURED');
  }

  const body = await c.req.json();
  const parsed = registerStudentSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات التسجيل غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }

  const { token, user, studentCode } = await registerStudentAccount(c.env.DB, secret, parsed.data);
  setSessionCookie(c, token);

  c.executionCtx.waitUntil(
    notifyStudentRegistration(c.env, c.env.DB, {
      name: parsed.data.name,
      phone: parsed.data.phone,
      studentCode,
      currentSurah: parsed.data.current_surah ?? 114,
      country: parsed.data.country,
      governorate: parsed.data.governorate,
      educationType: parsed.data.education_type,
    })
  );

  return ok(c, { user, needs_placement_exam: (parsed.data.current_surah ?? 114) < 114 }, 201);
}

export async function googleAuthController(c: AppContext) {
  const secret = c.env.JWT_SECRET;
  const googleClientId = c.env.GOOGLE_CLIENT_ID;
  if (!secret || !googleClientId) {
    throw new AppError('تسجيل الدخول بجوجل غير مفعّل بعد على الخادم', 503, 'GOOGLE_NOT_CONFIGURED');
  }

  const body = await c.req.json();
  const parsed = googleAuthSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات جوجل غير صالحة', 400, 'VALIDATION_ERROR');
  }

  const { token, user } = await authenticateWithGoogle(
    c.env.DB,
    secret,
    googleClientId,
    parsed.data.credential
  );
  setSessionCookie(c, token);
  return ok(c, { user });
}

export async function authProvidersController(c: AppContext) {
  return ok(c, {
    google_enabled: Boolean(c.env.GOOGLE_CLIENT_ID),
    google_client_id: c.env.GOOGLE_CLIENT_ID ?? null,
  });
}

export async function logoutController(c: AppContext) {
  const isSecure = c.req.url.startsWith('https://');
  deleteCookie(c, AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'Strict',
    path: '/',
  });
  return ok(c, { message: 'تم تسجيل الخروج بنجاح' });
}

export async function meController(c: AppContext) {
  const secret = c.env.JWT_SECRET;
  const token = getCookie(c, AUTH_COOKIE_NAME);
  if (!secret || !token) {
    return ok(c, { user: null });
  }

  const payload = await verifyJwt(token, secret);
  if (!payload) {
    return ok(c, { user: null });
  }

  const userRow = await c.env.DB.prepare(
    'SELECT id, name, phone, email, role, is_active FROM users WHERE id = ?'
  )
    .bind(payload.sub)
    .first<{
      id: number;
      name: string;
      phone: string | null;
      email: string | null;
      role: UserRole;
      is_active: number;
    }>();

  if (!userRow || userRow.is_active !== 1) {
    return ok(c, { user: null });
  }

  let studentId: number | undefined;
  let currentSurah: number | undefined;
  let placementCompleted: boolean | undefined;
  if (userRow.role === 'student') {
    const studentRow = await c.env.DB.prepare(
      'SELECT id, current_surah, placement_completed FROM students WHERE user_id = ?'
    )
      .bind(userRow.id)
      .first<{ id: number; current_surah: number; placement_completed: number }>();
    studentId = studentRow?.id;
    currentSurah = studentRow?.current_surah;
    placementCompleted = studentRow ? studentRow.placement_completed === 1 : undefined;
  }

  return ok(c, {
    user: {
      id: userRow.id,
      name: userRow.name,
      phone: userRow.phone,
      email: userRow.email,
      role: userRow.role,
      studentId,
      currentSurah,
      placementCompleted,
    },
  });
}
