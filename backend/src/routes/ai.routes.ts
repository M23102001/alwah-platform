import { Hono } from 'hono';
import {
  aiAgentController,
  aiChatController,
  aiOcrController,
  aiStatusController,
  aiToolsController,
} from '../controllers/ai.controller';
import { requireAuth } from '../middlewares/auth';
import { apiRateLimit } from '../middlewares/rateLimit';
import type { Bindings, Variables } from '../types/env';
import { AppError, ok } from '../utils/response';

export const aiRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

aiRoutes.use('*', requireAuth());
aiRoutes.get('/status', aiStatusController);
aiRoutes.post('/chat', apiRateLimit({ bucket: 'ai-chat', max: 30, windowMs: 60_000 }), aiChatController);
aiRoutes.get('/tools', aiToolsController);
aiRoutes.post('/agent', apiRateLimit({ bucket: 'ai-agent', max: 40, windowMs: 60_000 }), aiAgentController);
aiRoutes.post('/ocr', apiRateLimit({ bucket: 'ai-ocr', max: 20, windowMs: 60_000 }), aiOcrController);

aiRoutes.get('/methods', async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT id, slug, name_ar, name_en, description_ar FROM ai_memorization_methods WHERE is_active = 1 ORDER BY sort_order ASC`
  ).all();
  return ok(c, { methods: res.results });
});

aiRoutes.get('/library-knowledge', async (c) => {
  const q = (c.req.query('q') || '').trim();
  const category = (c.req.query('category') || '').trim();
  let sql = `SELECT id, title, author, category, edition_info, content_summary, is_favorite FROM ai_knowledge_sources WHERE is_approved = 1`;
  const binds: unknown[] = [];
  if (category) {
    sql += ` AND category = ?`;
    binds.push(category);
  }
  if (q) {
    sql += ` AND (title LIKE ? OR author LIKE ? OR content_summary LIKE ?)`;
    binds.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  sql += ` ORDER BY is_favorite DESC, id ASC`;
  const sources = await c.env.DB.prepare(sql).bind(...binds).all();

  let entriesSql = `
    SELECT e.id, e.entry_type, e.surah_number, e.ayah_from, e.ayah_to, e.title, e.content, e.chain_or_grade,
           s.title AS source_title, s.author AS source_author
    FROM ai_knowledge_entries e
    LEFT JOIN ai_knowledge_sources s ON s.id = e.source_id
    WHERE e.is_approved = 1
  `;
  const entryBinds: unknown[] = [];
  if (q) {
    entriesSql += ` AND (e.title LIKE ? OR e.content LIKE ?)`;
    entryBinds.push(`%${q}%`, `%${q}%`);
  }
  entriesSql += ` ORDER BY e.id DESC LIMIT 40`;
  const entries = await c.env.DB.prepare(entriesSql).bind(...entryBinds).all();

  return ok(c, { sources: sources.results, entries: entries.results });
});

async function canAccessStudentProfile(
  db: D1Database,
  user: { id: number; role: string; studentId?: number },
  targetStudentId: number
): Promise<boolean> {
  if (user.role === 'admin') return true;
  if (user.role === 'student') return user.studentId === targetStudentId;
  if (user.role === 'parent') {
    const link = await db
      .prepare('SELECT 1 FROM parent_students WHERE parent_user_id = ? AND student_id = ?')
      .bind(user.id, targetStudentId)
      .first();
    return Boolean(link);
  }
  if (user.role === 'teacher') {
    const stu = await db
      .prepare(
        `SELECT 1 FROM students s LEFT JOIN classes c ON c.id = s.class_id WHERE s.id = ? AND (c.teacher_id = ? OR EXISTS (SELECT 1 FROM daily_recitations dr WHERE dr.student_id = s.id AND dr.teacher_id = ?))`
      )
      .bind(targetStudentId, user.id, user.id)
      .first();
    return Boolean(stu);
  }
  return false;
}

aiRoutes.get('/memorization-profile', async (c) => {
  const user = c.get('user');
  const studentId = c.req.query('student_id') ? Number(c.req.query('student_id')) : user.studentId;
  if (!studentId) return ok(c, { profiles: [] });

  if (!(await canAccessStudentProfile(c.env.DB, user, studentId))) {
    throw new AppError('لا تملك صلاحية عرض ملف هذا الطالب', 403, 'FORBIDDEN');
  }

  const res = await c.env.DB.prepare(
    `SELECT p.*, qs.name_ar AS surah_name
     FROM ai_memorization_profiles p
     LEFT JOIN quran_surahs qs ON qs.number = p.surah_number
     WHERE p.student_id = ?
     ORDER BY p.updated_at DESC, p.id DESC`
  )
    .bind(studentId)
    .all();
  return ok(c, { profiles: res.results });
});

aiRoutes.post('/memorization-profile', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as {
    student_id?: number;
    surah_number?: number;
    ayah_from?: number;
    ayah_to?: number;
    mastery_score?: number;
    weak_words?: string;
    notes?: string;
  };
  const studentId = body.student_id ? Number(body.student_id) : user.studentId;
  if (!studentId || !body.surah_number) {
    return ok(c, { saved: false });
  }

  if (!(await canAccessStudentProfile(c.env.DB, user, studentId))) {
    throw new AppError('لا تملك صلاحية تعديل ملف هذا الطالب', 403, 'FORBIDDEN');
  }

  const score = Math.min(100, Math.max(0, Number(body.mastery_score) || 75));
  const daysUntilNext = score >= 90 ? 7 : score >= 75 ? 3 : 1;
  const nextDate = new Date(Date.now() + daysUntilNext * 86400000).toISOString().slice(0, 10);

  await c.env.DB.prepare(
    `INSERT INTO ai_memorization_profiles
     (student_id, surah_number, ayah_from, ayah_to, mastery_score, review_count, next_review_date, weak_words, notes)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`
  )
    .bind(
      studentId,
      body.surah_number,
      body.ayah_from ?? 1,
      body.ayah_to ?? 5,
      score,
      nextDate,
      (body.weak_words || '').trim(),
      (body.notes || '').trim()
    )
    .run();

  return ok(c, { saved: true, next_review_date: nextDate });
});
