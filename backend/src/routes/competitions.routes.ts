import { Hono } from 'hono';
import { z } from 'zod';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/rbac';
import type { Bindings, Variables } from '../types/env';
import { AppError, ok } from '../utils/response';
import { dateSchema, idParamSchema } from '../validators/common';

const createCompetitionSchema = z.object({
  title: z.string().trim().min(2, 'عنوان المسابقة مطلوب').max(120),
  description: z.string().trim().min(4, 'الوصف مطلوب').max(500),
  level: z.string().trim().min(2, 'المستوى مطلوب').max(80),
  prize: z.string().trim().min(2, 'الجائزة مطلوبة').max(120),
  deadline: dateSchema,
});

export const competitionRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

competitionRoutes.use('*', requireAuth());

competitionRoutes.get('/', async (c) => {
  const res = await c.env.DB.prepare(
    'SELECT * FROM competitions ORDER BY is_active DESC, deadline DESC, id DESC'
  ).all();
  return ok(c, { competitions: res.results });
});

competitionRoutes.post('/', requireRole('admin'), async (c) => {
  const body = await c.req.json();
  const parsed = createCompetitionSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات المسابقة غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }
  const d = parsed.data;
  const res = await c.env.DB.prepare(
    'INSERT INTO competitions (title, description, level, prize, deadline, is_active) VALUES (?, ?, ?, ?, ?, 1)'
  )
    .bind(d.title, d.description, d.level, d.prize, d.deadline)
    .run();
  return ok(c, { id: res.meta.last_row_id }, 201);
});

competitionRoutes.delete('/:id', requireRole('admin'), async (c) => {
  const parsed = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!parsed.success) throw new AppError('معرف غير صالح', 400, 'INVALID_ID');
  await c.env.DB.prepare('DELETE FROM competitions WHERE id = ?').bind(parsed.data.id).run();
  return ok(c, { deleted: true });
});
