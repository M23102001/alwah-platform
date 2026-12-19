import { generatePlacementExam, submitPlacementExam } from '../services/exam.service';
import { getStudentOverview, getStudentRecitations } from '../services/student.service';
import type { AppContext } from '../types/env';
import { AppError, ok } from '../utils/response';
import { dateSchema } from '../validators/common';

export async function studentOverviewController(c: AppContext) {
  const user = c.get('user');
  const overview = await getStudentOverview(c.env.DB, user.id);
  return ok(c, overview);
}

export async function studentRecitationsController(c: AppContext) {
  const user = c.get('user');
  const dateParam = c.req.query('date');
  if (dateParam) {
    const parsed = dateSchema.safeParse(dateParam);
    if (!parsed.success) {
      throw new AppError('صيغة التاريخ غير صالحة', 400, 'INVALID_DATE');
    }
  }
  const recitations = await getStudentRecitations(c.env.DB, user.id, dateParam);
  return ok(c, { recitations });
}

export async function generatePlacementExamController(c: AppContext) {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as { from_surah?: number };

  let fromSurah = Number(body.from_surah);
  if (!Number.isInteger(fromSurah) || fromSurah < 1 || fromSurah > 114) {
    const student = await c.env.DB.prepare('SELECT current_surah FROM students WHERE user_id = ?')
      .bind(user.id)
      .first<{ current_surah: number }>();
    fromSurah = student?.current_surah ?? 114;
  }

  const exam = await generatePlacementExam(c.env.DB, fromSurah);
  return ok(c, exam);
}

export async function submitPlacementExamController(c: AppContext) {
  const user = c.get('user');
  const body = (await c.req.json()) as {
    from_surah?: number;
    answers?: Array<{ correct_index: number; selected_index: number }>;
  };

  if (!body || !Array.isArray(body.answers) || body.answers.length === 0) {
    throw new AppError('إجابات الاختبار مطلوبة', 400, 'VALIDATION_ERROR');
  }

  const fromSurah = Number(body.from_surah) || 114;
  const result = await submitPlacementExam(c.env.DB, user.id, {
    from_surah: fromSurah,
    answers: body.answers,
  });
  return ok(c, result, 201);
}
