import {
  bulkCreateStudentsAdmin,
  createClassAdmin,
  createFinanceAdmin,
  createSalaryAdmin,
  createUserAdmin,
  deleteClassAdmin,
  deleteFinanceAdmin,
  deleteUserAdmin,
  getAdminKpis,
  getFinancialReportAdmin,
  getGradingRules,
  getMonthlyStudentRankingsAdmin,
  getTeacherAttendanceReportAdmin,
  listClassesAdmin,
  listAdminNotifications,
  listFinancesAdmin,
  listPasswordResetsAdmin,
  listSalariesAdmin,
  listTeacherAttendanceAdmin,
  listUsersAdmin,
  markAdminNotificationsRead,
  updateClassAdmin,
  updateGradingRules,
  updateSalaryAdmin,
  updateUserAdmin,
  upsertTeacherAttendanceAdmin,
} from '../services/admin.service';
import type { AppContext } from '../types/env';
import { AppError, ok } from '../utils/response';
import {
  bulkStudentsSchema,
  createClassSchema,
  createFinanceSchema,
  createSalarySchema,
  createUserSchema,
  updateClassSchema,
  updateSalaryStatusSchema,
  updateUserSchema,
} from '../validators/admin';
import { idParamSchema } from '../validators/common';

export async function adminKpisController(c: AppContext) {
  const month = c.req.query('month') ?? new Date().toISOString().slice(0, 7);
  const kpis = await getAdminKpis(c.env.DB, month);
  return ok(c, { kpis, month });
}

export async function adminStudentReportController(c: AppContext) {
  const month = c.req.query('month') ?? new Date().toISOString().slice(0, 7);
  const fromDate = c.req.query('fromDate');
  const toDate = c.req.query('toDate');
  const mode = c.req.query('mode') as 'all' | 'online' | 'offline' | undefined;
  const studentIdParam = c.req.query('studentId');
  const studentId = studentIdParam ? Number(studentIdParam) : undefined;
  const students = await getMonthlyStudentRankingsAdmin(c.env.DB, month, {
    fromDate,
    toDate,
    mode,
    studentId,
  });
  return ok(c, { students, month });
}

export async function adminTeacherReportController(c: AppContext) {
  const month = c.req.query('month') ?? new Date().toISOString().slice(0, 7);
  const fromDate = c.req.query('fromDate');
  const toDate = c.req.query('toDate');
  const teacherIdParam = c.req.query('teacherId');
  const teacherId = teacherIdParam ? Number(teacherIdParam) : undefined;
  const teachers = await getTeacherAttendanceReportAdmin(c.env.DB, month, {
    fromDate,
    toDate,
    teacherId,
  });
  return ok(c, { teachers, month });
}

export async function adminFinanceReportController(c: AppContext) {
  const month = c.req.query('month') ?? new Date().toISOString().slice(0, 7);
  const fromDate = c.req.query('fromDate');
  const toDate = c.req.query('toDate');
  const report = await getFinancialReportAdmin(c.env.DB, month, { fromDate, toDate });
  return ok(c, { report, month });
}

export async function listUsersController(c: AppContext) {
  const role = c.req.query('role');
  const users = await listUsersAdmin(c.env.DB, role);
  return ok(c, { users });
}

export async function createUserController(c: AppContext) {
  const body = await c.req.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات المستخدم غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }
  const created = await createUserAdmin(c.env.DB, parsed.data);
  return ok(c, created, 201);
}

export async function bulkStudentsController(c: AppContext) {
  const body = await c.req.json();
  const parsed = bulkStudentsSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات القائمة غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }
  const students = await bulkCreateStudentsAdmin(c.env.DB, parsed.data);
  return ok(c, { students }, 201);
}

export async function updateUserController(c: AppContext) {
  const idParsed = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!idParsed.success) throw new AppError('معرف غير صالح', 400, 'INVALID_ID');

  const body = await c.req.json();
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات التحديث غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }
  await updateUserAdmin(c.env.DB, idParsed.data.id, parsed.data);
  return ok(c, { updated: true });
}

export async function deleteUserController(c: AppContext) {
  const idParsed = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!idParsed.success) throw new AppError('معرف غير صالح', 400, 'INVALID_ID');
  const actor = c.get('user');
  await deleteUserAdmin(c.env.DB, idParsed.data.id, actor.id);
  return ok(c, { deleted: true });
}

export async function listClassesController(c: AppContext) {
  const classes = await listClassesAdmin(c.env.DB);
  return ok(c, { classes });
}

export async function createClassController(c: AppContext) {
  const body = await c.req.json();
  const parsed = createClassSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات الحلقة غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }
  const created = await createClassAdmin(c.env.DB, parsed.data);
  return ok(c, created, 201);
}

export async function updateClassController(c: AppContext) {
  const idParsed = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!idParsed.success) throw new AppError('معرف غير صالح', 400, 'INVALID_ID');
  const body = await c.req.json();
  const parsed = updateClassSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات التحديث غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }
  await updateClassAdmin(c.env.DB, idParsed.data.id, parsed.data);
  return ok(c, { updated: true });
}

export async function deleteClassController(c: AppContext) {
  const idParsed = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!idParsed.success) throw new AppError('معرف غير صالح', 400, 'INVALID_ID');
  await deleteClassAdmin(c.env.DB, idParsed.data.id);
  return ok(c, { deleted: true });
}

export async function listFinancesController(c: AppContext) {
  const month = c.req.query('month');
  const type = c.req.query('type');
  const finances = await listFinancesAdmin(c.env.DB, month, type);
  return ok(c, { finances });
}

export async function createFinanceController(c: AppContext) {
  const user = c.get('user');
  const body = await c.req.json();
  const parsed = createFinanceSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات السجل المالي غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }
  const created = await createFinanceAdmin(c.env.DB, user.id, parsed.data);
  return ok(c, created, 201);
}

export async function deleteFinanceController(c: AppContext) {
  const idParsed = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!idParsed.success) throw new AppError('معرف غير صالح', 400, 'INVALID_ID');
  await deleteFinanceAdmin(c.env.DB, idParsed.data.id);
  return ok(c, { deleted: true });
}

export async function listSalariesController(c: AppContext) {
  const month = c.req.query('month');
  const salaries = await listSalariesAdmin(c.env.DB, month);
  return ok(c, { salaries });
}

export async function createSalaryController(c: AppContext) {
  const body = await c.req.json();
  const parsed = createSalarySchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات الراتب غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }
  const created = await createSalaryAdmin(c.env.DB, parsed.data);
  return ok(c, created, 201);
}

export async function updateSalaryController(c: AppContext) {
  const idParsed = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!idParsed.success) throw new AppError('معرف غير صالح', 400, 'INVALID_ID');
  const body = await c.req.json();
  const parsed = updateSalaryStatusSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات تحديث الراتب غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }
  await updateSalaryAdmin(c.env.DB, idParsed.data.id, parsed.data);
  return ok(c, { updated: true });
}

export async function getGradingSettingsController(c: AppContext) {
  const rules = await getGradingRules(c.env.DB);
  return ok(c, { rules });
}

export async function updateGradingSettingsController(c: AppContext) {
  const body = (await c.req.json()) as Record<string, unknown>;
  const rules = {
    hifz_weight: Math.max(0.1, Math.min(5, Number(body.hifz_weight) || 1)),
    tajweed_weight: Math.max(0.1, Math.min(5, Number(body.tajweed_weight) || 0.5)),
    tashkeel_weight: Math.max(0.05, Math.min(5, Number(body.tashkeel_weight) || 0.25)),
    min_excellent: Math.max(50, Math.min(100, Number(body.min_excellent) || 90)),
    min_very_good: Math.max(40, Math.min(99, Number(body.min_very_good) || 80)),
    min_good: Math.max(30, Math.min(95, Number(body.min_good) || 70)),
    min_acceptable: Math.max(20, Math.min(90, Number(body.min_acceptable) || 55)),
  };
  const saved = await updateGradingRules(c.env.DB, rules);
  return ok(c, { rules: saved });
}

export async function listPasswordResetsController(c: AppContext) {
  const resets = await listPasswordResetsAdmin(c.env.DB);
  return ok(c, { resets });
}

export async function listTeacherAttendanceController(c: AppContext) {
  const date = c.req.query('date') ?? new Date().toISOString().slice(0, 10);
  const records = await listTeacherAttendanceAdmin(c.env.DB, date);
  return ok(c, { records, date });
}

export async function upsertTeacherAttendanceController(c: AppContext) {
  const body = await c.req.json<{
    teacher_id?: number;
    date?: string;
    check_in_time?: string | null;
    check_out_time?: string | null;
    status?: 'present' | 'absent' | 'excused';
    notes?: string;
  }>();
  if (!body.teacher_id || !body.date || !body.status) {
    throw new AppError('بيانات الحضور والانصراف غير مكتملة', 400, 'VALIDATION_ERROR');
  }
  const record = await upsertTeacherAttendanceAdmin(c.env.DB, {
    teacher_id: Number(body.teacher_id),
    date: body.date,
    check_in_time: body.check_in_time,
    check_out_time: body.check_out_time,
    status: body.status,
    notes: body.notes,
  });
  return ok(c, { record });
}

export async function listNotificationsController(c: AppContext) {
  const data = await listAdminNotifications(c.env.DB);
  return ok(c, data);
}

export async function markNotificationsReadController(c: AppContext) {
  const body = await c.req.json<{ id?: number }>().catch(() => ({} as { id?: number }));
  const result = await markAdminNotificationsRead(c.env.DB, body.id);
  return ok(c, result);
}
