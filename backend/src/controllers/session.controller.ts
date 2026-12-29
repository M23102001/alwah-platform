import {
  createOnlineSession,
  getSessionBySlug,
  inviteStudentsToSession,
  listOnlineSessions,
  toggleSessionActive,
} from '../services/session.service';
import type { AppContext } from '../types/env';
import { AppError, ok } from '../utils/response';
import { idParamSchema } from '../validators/common';
import { createSessionSchema } from '../validators/teacher';

export async function listSessionsController(c: AppContext) {
  const user = c.get('user');
  const sessions = await listOnlineSessions(c.env.DB, user);
  return ok(c, { sessions });
}

export async function inviteSessionController(c: AppContext) {
  const user = c.get('user');
  const slug = c.req.param('slug');
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    throw new AppError('معرف الغرفة غير صالح', 400, 'INVALID_ROOM_SLUG');
  }
  const body = (await c.req.json().catch(() => ({}))) as { student_ids?: number[] };
  const ids = Array.isArray(body.student_ids) ? body.student_ids.map(Number).filter(Boolean) : [];
  if (ids.length === 0) {
    throw new AppError('اختر طالباً واحداً على الأقل للدعوة', 400, 'NO_STUDENTS');
  }
  const res = await inviteStudentsToSession(c.env.DB, slug, user.id, ids);
  return ok(c, res);
}

export async function getSessionController(c: AppContext) {
  const slug = c.req.param('slug');
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    throw new AppError('معرف الغرفة غير صالح', 400, 'INVALID_ROOM_SLUG');
  }
  const session = await getSessionBySlug(c.env.DB, slug);
  return ok(c, { session });
}

export async function createSessionController(c: AppContext) {
  const user = c.get('user');
  const body = await c.req.json();
  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات الجلسة غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }
  const session = await createOnlineSession(c.env.DB, user.id, parsed.data);
  return ok(c, { session }, 201);
}

export async function toggleSessionController(c: AppContext) {
  const parsed = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!parsed.success) {
    throw new AppError('معرف الجلسة غير صالح', 400, 'INVALID_ID');
  }
  const body = (await c.req.json()) as { is_active?: boolean };
  await toggleSessionActive(c.env.DB, parsed.data.id, Boolean(body.is_active));
  return ok(c, { updated: true });
}
