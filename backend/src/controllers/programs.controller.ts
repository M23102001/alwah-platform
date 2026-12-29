import type { Context } from 'hono';
import {
  createProgram,
  deleteProgram,
  enrollInProgram,
  listProgramEnrollments,
  listPrograms,
  updateEnrollmentStatus,
  updateProgram,
  type EnrollmentStatus,
  type ProgramCategory,
} from '../services/programs.service';
import type { Bindings, Variables } from '../types/env';
import { AppError, ok } from '../utils/response';

type AppCtx = Context<{ Bindings: Bindings; Variables: Variables }>;

const VALID_CATEGORIES = new Set<ProgramCategory>(['quran_ijazah', 'tajweed_course', 'hadith_ijazah']);
const VALID_STATUSES = new Set<EnrollmentStatus>(['pending', 'approved', 'active', 'completed', 'rejected']);

export async function listProgramsController(c: AppCtx) {
  const user = c.get('user');
  const includeInactive = user?.role === 'admin' && c.req.query('all') === '1';
  const programs = await listPrograms(c.env.DB, includeInactive);
  return ok(c, { programs });
}

export async function createProgramController(c: AppCtx) {
  const body = await c.req.json<Record<string, unknown>>();
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const category = typeof body.category === 'string' ? (body.category as ProgramCategory) : 'quran_ijazah';
  if (title.length < 3 || !VALID_CATEGORIES.has(category)) {
    throw new AppError('بيانات البرنامج غير مكتملة', 400, 'VALIDATION_ERROR');
  }
  const program = await createProgram(c.env.DB, {
    title,
    category,
    description: typeof body.description === 'string' ? body.description : '',
    target_audience: typeof body.target_audience === 'string' ? body.target_audience : '',
    age_group: typeof body.age_group === 'string' ? body.age_group : '',
    conditions: typeof body.conditions === 'string' ? body.conditions : '',
    duration: typeof body.duration === 'string' ? body.duration : '',
    fees: typeof body.fees === 'string' ? body.fees : '',
    teacher_name: typeof body.teacher_name === 'string' ? body.teacher_name : '',
    sanad_details: typeof body.sanad_details === 'string' ? body.sanad_details : '',
    riwayat_or_books: typeof body.riwayat_or_books === 'string' ? body.riwayat_or_books : '',
    levels_text: typeof body.levels_text === 'string' ? body.levels_text : '',
    is_active: typeof body.is_active === 'boolean' ? body.is_active : true,
  });
  return ok(c, { program }, 201);
}

export async function updateProgramController(c: AppCtx) {
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) throw new AppError('معرف غير صالح', 400, 'INVALID_ID');
  const body = await c.req.json<Record<string, unknown>>();
  if (body.category && !VALID_CATEGORIES.has(body.category as ProgramCategory)) {
    throw new AppError('تصنيف البرنامج غير صالح', 400, 'VALIDATION_ERROR');
  }
  const program = await updateProgram(c.env.DB, id, body);
  return ok(c, { program });
}

export async function deleteProgramController(c: AppCtx) {
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) throw new AppError('معرف غير صالح', 400, 'INVALID_ID');
  await deleteProgram(c.env.DB, id);
  return ok(c, { deleted: true });
}

export async function enrollInProgramController(c: AppCtx) {
  const programId = Number(c.req.param('id'));
  if (!Number.isInteger(programId) || programId <= 0) throw new AppError('معرف البرنامج غير صالح', 400, 'INVALID_ID');
  const body = await c.req.json<Record<string, unknown>>();
  const applicantName = typeof body.applicant_name === 'string' ? body.applicant_name.trim() : '';
  const applicantPhone = typeof body.applicant_phone === 'string' ? body.applicant_phone.trim() : '';
  if (applicantName.length < 2 || applicantPhone.length < 6) {
    throw new AppError('الاسم ورقم الهاتف مطلوبان للتسجيل', 400, 'VALIDATION_ERROR');
  }

  const user = c.get('user');
  let studentId: number | null = null;
  if (user?.role === 'student') {
    const st = await c.env.DB.prepare('SELECT id FROM students WHERE user_id = ?')
      .bind(user.id)
      .first<{ id: number }>();
    studentId = st?.id ?? null;
  }

  const enrollment = await enrollInProgram(c.env.DB, programId, {
    student_id: studentId,
    applicant_name: applicantName,
    applicant_phone: applicantPhone,
    age: typeof body.age === 'number' ? body.age : null,
    current_level: typeof body.current_level === 'string' ? body.current_level : '',
    notes: typeof body.notes === 'string' ? body.notes : '',
  });
  return ok(c, { enrollment }, 201);
}

export async function listProgramEnrollmentsController(c: AppCtx) {
  const enrollments = await listProgramEnrollments(c.env.DB);
  return ok(c, { enrollments });
}

export async function updateEnrollmentStatusController(c: AppCtx) {
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) throw new AppError('معرف غير صالح', 400, 'INVALID_ID');
  const body = await c.req.json<{ status?: string }>();
  if (!body.status || !VALID_STATUSES.has(body.status as EnrollmentStatus)) {
    throw new AppError('حالة التسجيل غير صالحة', 400, 'VALIDATION_ERROR');
  }
  const enrollment = await updateEnrollmentStatus(c.env.DB, id, body.status as EnrollmentStatus);
  return ok(c, { enrollment });
}
