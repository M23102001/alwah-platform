import { Hono } from 'hono';
import { requireAuth } from '../middlewares/auth';
import { apiRateLimit } from '../middlewares/rateLimit';
import { requireRole } from '../middlewares/rbac';
import type { Bindings, Variables } from '../types/env';
import { logAudit } from '../utils/audit';
import { AppError, ok } from '../utils/response';

export const parentRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

parentRoutes.use('*', requireAuth());

parentRoutes.get('/children', requireRole('parent', 'admin'), async (c) => {
  const user = c.get('user');
  const parentId =
    user.role === 'admin' && c.req.query('parent_id') ? Number(c.req.query('parent_id')) : user.id;

  const childrenRes = await c.env.DB.prepare(
    `SELECT
      st.id, st.student_code, st.current_surah, st.attendance_mode, st.fee_type, st.branch,
      u.name, u.phone,
      c.name AS class_name,
      t.name AS teacher_name,
      qs.name_ar AS current_surah_name,
      ps.relationship
     FROM parent_students ps
     JOIN students st ON st.id = ps.student_id
     JOIN users u ON u.id = st.user_id
     LEFT JOIN classes c ON c.id = st.class_id
     LEFT JOIN users t ON t.id = c.teacher_id
     LEFT JOIN quran_surahs qs ON qs.number = st.current_surah
     WHERE ps.parent_user_id = ?
     ORDER BY u.name ASC`
  )
    .bind(parentId)
    .all();

  const children = [];
  for (const ch of childrenRes.results as Array<Record<string, unknown>>) {
    const sid = Number(ch.id);
    // Fixed: uses real daily_recitations columns (date, lawh_*, madi1_*)
    const recitations = await c.env.DB.prepare(
      `SELECT dr.id,
              dr.date AS recitation_date,
              dr.date,
              CASE WHEN dr.lawh_surah IS NOT NULL THEN 'lawh' ELSE 'madi' END AS section_type,
              COALESCE(dr.lawh_grade, dr.madi1_grade) AS grade,
              dr.notes,
              COALESCE(dr.lawh_from, dr.madi1_from) AS from_ayah,
              COALESCE(dr.lawh_to, dr.madi1_to) AS to_ayah,
              COALESCE(s1.name_ar, s2.name_ar) AS surah_name
       FROM daily_recitations dr
       LEFT JOIN quran_surahs s1 ON s1.number = dr.lawh_surah
       LEFT JOIN quran_surahs s2 ON s2.number = dr.madi1_surah
       WHERE dr.student_id = ?
       ORDER BY dr.date DESC, dr.id DESC
       LIMIT 10`
    )
      .bind(sid)
      .all();

    const sessions = await c.env.DB.prepare(
      `SELECT id, title, scheduled_at, duration_minutes, session_status, room_slug
       FROM online_sessions
       WHERE student_id = ? AND COALESCE(session_status, 'scheduled') != 'cancelled'
       ORDER BY scheduled_at ASC
       LIMIT 5`
    )
      .bind(sid)
      .all();

    const certs = await c.env.DB.prepare(
      `SELECT id, title, issued_at FROM certificates WHERE student_id = ? ORDER BY id DESC LIMIT 10`
    )
      .bind(sid)
      .all();

    children.push({
      ...ch,
      recent_recitations: recitations.results,
      upcoming_sessions: sessions.results,
      certificates: certs.results,
    });
  }

  return ok(c, { children });
});

parentRoutes.post(
  '/link-child',
  apiRateLimit({ bucket: 'link-child', max: 15, windowMs: 60_000 }),
  requireRole('parent', 'admin'),
  async (c) => {
    const user = c.get('user');
    const body = (await c.req.json().catch(() => ({}))) as {
      student_code?: string;
      relationship?: string;
      parent_user_id?: number;
    };
    const code = (body.student_code || '').trim();
    if (!code || code.length < 4) {
      throw new AppError('يرجى إدخال كود الطالب بشكل صحيح', 400, 'MISSING_CODE');
    }

    const student = await c.env.DB.prepare(
      `SELECT id FROM students WHERE UPPER(student_code) = UPPER(?) OR UPPER(family_code) = UPPER(?) LIMIT 1`
    )
      .bind(code, code)
      .first<{ id: number }>();

    if (!student) {
      throw new AppError('لم يتم العثور على طالب بهذا الكود', 404, 'STUDENT_NOT_FOUND');
    }

    const parentId = user.role === 'admin' && body.parent_user_id ? Number(body.parent_user_id) : user.id;

    await c.env.DB.prepare(
      `INSERT OR IGNORE INTO parent_students (parent_user_id, student_id, relationship)
       VALUES (?, ?, ?)`
    )
      .bind(parentId, student.id, (body.relationship || 'ولي أمر').trim())
      .run();

    void logAudit(c.env.DB, user, 'LINK_CHILD', 'parent_students', student.id, `Linked parent ${parentId} via code`);
    return ok(c, { linked: true, student_id: student.id });
  }
);
