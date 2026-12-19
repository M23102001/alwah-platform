import {
  createOnlineSession,
  getSessionBySlug,
  listOnlineSessions,
  toggleSessionActive,
} from '../services/session.service';
import type { AppContext } from '../types/env';
import { AppError, ok } from '../utils/response';
import { idParamSchema } from '../validators/common';
import { createSessionSchema } from '../validators/teacher';

export async function listSessionsController(c: AppContext) {
  const sessions = await listOnlineSessions(c.env.DB);
  return ok(c, { sessions });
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
