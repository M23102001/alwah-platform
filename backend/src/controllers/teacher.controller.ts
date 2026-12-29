import { generateSurahExamQuestions, saveSurahExamResult } from '../services/exam.service';
import {
  createDailyRecitation,
  getDailyAttendance,
  getStudentDueAndToday,
  getStudentRecentRecitations,
  listAllStudentsForTeacher,
  listClassesForTeacher,
  saveRecitationSlot,
  updateStudentForTeacher,
} from '../services/teacher.service';
import type { AppContext } from '../types/env';
import { AppError, ok } from '../utils/response';
import { dateSchema, idParamSchema } from '../validators/common';
import {
  createRecitationSchema,
  generateExamSchema,
  saveRecitationSlotSchema,
  submitExamSchema,
  updateStudentByTeacherSchema,
} from '../validators/teacher';

export async function listTeacherClassesController(c: AppContext) {
  const classes = await listClassesForTeacher(c.env.DB);
  return ok(c, { classes });
}

export async function listTeacherStudentsController(c: AppContext) {
  const user = c.get('user');
  const search = c.req.query('search');
  const classIdRaw = c.req.query('classId');
  const classId = classIdRaw ? Number(classIdRaw) : undefined;
  let branch: string | undefined = c.req.query('branch');
  if (user?.role === 'teacher') {
    const uRow = await c.env.DB.prepare('SELECT branch FROM users WHERE id = ?')
      .bind(user.id)
      .first<{ branch: string }>();
    branch = uRow?.branch ?? user.branch ?? 'المنشأة الجديدة';
  }
  const students = await listAllStudentsForTeacher(c.env.DB, search, classId, branch);
  return ok(c, { students });
}

export async function getStudentRecitationsForTeacherController(c: AppContext) {
  const parsed = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!parsed.success) {
    throw new AppError('معرف الطالب غير صالح', 400, 'INVALID_ID');
  }
  const recitations = await getStudentRecentRecitations(c.env.DB, parsed.data.id);
  return ok(c, { recitations });
}

export async function createRecitationController(c: AppContext) {
  const user = c.get('user');
  const body = await c.req.json();
  const parsed = createRecitationSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات التسميع غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }

  const result = await createDailyRecitation(c.env.DB, user.id, parsed.data);
  return ok(c, result, 201);
}

export async function generateExamController(c: AppContext) {
  const body = await c.req.json();
  const parsed = generateExamSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات إنشاء الاختبار غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }

  const exam = await generateSurahExamQuestions(
    c.env.DB,
    parsed.data.surah_number,
    parsed.data.difficulty
  );
  return ok(c, exam);
}

export async function submitExamController(c: AppContext) {
  const user = c.get('user');
  const body = await c.req.json();
  const parsed = submitExamSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات حفظ الاختبار غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }

  const saved = await saveSurahExamResult(c.env.DB, {
    ...parsed.data,
    teacher_id: user.id,
  });
  return ok(c, saved, 201);
}

export async function getDailyAttendanceController(c: AppContext) {
  const dateParam = c.req.query('date') || new Date().toISOString().slice(0, 10);
  const parsedDate = dateSchema.safeParse(dateParam);
  if (!parsedDate.success) {
    throw new AppError('صيغة التاريخ غير صالحة', 400, 'INVALID_DATE');
  }
  const classIdRaw = c.req.query('classId');
  const classId = classIdRaw ? Number(classIdRaw) : undefined;
  const stats = await getDailyAttendance(c.env.DB, parsedDate.data, classId);
  return ok(c, stats);
}

export async function saveRecitationSlotController(c: AppContext) {
  const user = c.get('user');
  const body = await c.req.json();
  const parsed = saveRecitationSlotSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات التسميع غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }
  const result = await saveRecitationSlot(c.env.DB, user.id, parsed.data);
  return ok(c, result, 200);
}

export async function getStudentDueController(c: AppContext) {
  const parsed = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!parsed.success) {
    throw new AppError('معرف الطالب غير صالح', 400, 'INVALID_ID');
  }
  const dateParam = c.req.query('date') || new Date().toISOString().slice(0, 10);
  const parsedDate = dateSchema.safeParse(dateParam);
  if (!parsedDate.success) {
    throw new AppError('صيغة التاريخ غير صالحة', 400, 'INVALID_DATE');
  }
  const data = await getStudentDueAndToday(c.env.DB, parsed.data.id, parsedDate.data);
  return ok(c, data);
}

export async function updateStudentByTeacherController(c: AppContext) {
  const parsedId = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!parsedId.success) {
    throw new AppError('معرف الطالب غير صالح', 400, 'INVALID_ID');
  }
  const body = await c.req.json();
  const parsedBody = updateStudentByTeacherSchema.safeParse(body);
  if (!parsedBody.success) {
    throw new AppError('بيانات التحديث غير صالحة', 400, 'VALIDATION_ERROR', parsedBody.error.flatten());
  }
  const res = await updateStudentForTeacher(c.env.DB, parsedId.data.id, parsedBody.data);
  return ok(c, res);
}
