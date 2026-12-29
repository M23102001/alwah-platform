import { Hono } from 'hono';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/rbac';
import {
  assertTreasuryAccess,
  createStaffAdvance,
  getTreasurySummary,
  recordStudentPayment,
  updateStaffAdvanceStatus,
} from '../services/treasury.service';
import type { Bindings, Variables } from '../types/env';
import { AppError, ok } from '../utils/response';

export const treasuryRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

treasuryRoutes.use('*', requireAuth());

treasuryRoutes.get('/summary', async (c) => {
  const user = c.get('user')!;
  await assertTreasuryAccess(c.env.DB, user.id, user.role);
  const month = c.req.query('month') ?? new Date().toISOString().slice(0, 7);
  let branch: string | undefined = c.req.query('branch');
  if (user.role === 'teacher') {
    const uRow = await c.env.DB.prepare('SELECT branch FROM users WHERE id = ?').bind(user.id).first<{ branch: string }>();
    branch = uRow?.branch ?? user.branch ?? 'المنشأة الجديدة';
  }
  const summary = await getTreasurySummary(c.env.DB, month, branch);
  return ok(c, { summary });
});

treasuryRoutes.post('/payments', async (c) => {
  const user = c.get('user')!;
  await assertTreasuryAccess(c.env.DB, user.id, user.role);
  const body = await c.req.json<{
    student_id?: number;
    month?: string;
    fee_kind?: 'monthly' | 'revision' | 'other';
    amount?: number;
    notes?: string;
    paid_at?: string;
  }>();
  if (!body.student_id || !body.month || !body.amount || body.amount <= 0) {
    throw new AppError('بيانات التحصيل غير مكتملة', 400, 'VALIDATION_ERROR');
  }
  const result = await recordStudentPayment(c.env.DB, user.id, {
    student_id: Number(body.student_id),
    month: body.month,
    fee_kind: body.fee_kind ?? 'monthly',
    amount: Number(body.amount),
    notes: body.notes,
    paid_at: body.paid_at,
  });
  return ok(c, result, 201);
});

treasuryRoutes.post('/donations', async (c) => {
  const user = c.get('user')!;
  await assertTreasuryAccess(c.env.DB, user.id, user.role);
  const body = await c.req.json<{ donor_name?: string; amount?: number; date?: string; notes?: string; branch?: string }>();
  if (!body.amount || body.amount <= 0) {
    throw new AppError('يرجى إدخال مبلغ التبرع', 400, 'VALIDATION_ERROR');
  }
  const date = body.date?.trim() || new Date().toISOString().slice(0, 10);
  let branch = body.branch === 'تاج العجم' ? 'تاج العجم' : 'المنشأة الجديدة';
  if (user.role === 'teacher') {
    const uRow = await c.env.DB.prepare('SELECT branch FROM users WHERE id = ?').bind(user.id).first<{ branch: string }>();
    branch = uRow?.branch ?? user.branch ?? 'المنشأة الجديدة';
  }
  const desc = `تبرع (${branch})${body.donor_name?.trim() ? ` من: ${body.donor_name.trim()}` : ''}${body.notes?.trim() ? ` — ${body.notes.trim()}` : ''}`;
  await c.env.DB.prepare(
    `INSERT INTO finances (type, category, amount, description, date, branch, collected_by)
     VALUES ('income', 'تبرعات', ?, ?, ?, ?, ?)`
  )
    .bind(Number(body.amount), desc, date, branch, user.id)
    .run();
  return ok(c, { recorded: true }, 201);
});

treasuryRoutes.post('/advances', requireRole('admin'), async (c) => {
  const user = c.get('user')!;
  const body = await c.req.json<{ user_id?: number; amount?: number; month?: string; reason?: string }>();
  if (!body.user_id || !body.amount || body.amount <= 0 || !body.month) {
    throw new AppError('بيانات السلفة غير مكتملة', 400, 'VALIDATION_ERROR');
  }
  const advance = await createStaffAdvance(c.env.DB, user.id, {
    user_id: Number(body.user_id),
    amount: Number(body.amount),
    month: body.month,
    reason: body.reason,
  });
  return ok(c, { advance }, 201);
});

treasuryRoutes.patch('/advances/:id', requireRole('admin'), async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json<{ status?: 'open' | 'deducted' | 'repaid' }>();
  if (!Number.isInteger(id) || id <= 0 || !body.status) {
    throw new AppError('بيانات غير صالحة', 400, 'VALIDATION_ERROR');
  }
  const advance = await updateStaffAdvanceStatus(c.env.DB, id, body.status);
  return ok(c, { advance });
});
