import { Hono } from 'hono';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/rbac';
import type { Bindings, Variables } from '../types/env';
import { buildMessageEmailHtml, sendEmailNotification } from '../services/email.service';
import { logAudit } from '../utils/audit';
import { AppError, ok } from '../utils/response';

export const portalRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

portalRoutes.use('*', requireAuth());

const VALID_GRADES = new Set(['امتياز', 'جيد جداً', 'جيد', 'مقبول', 'ضعيف (إعادة)']);

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

function parseErrorsJson(raw: string | null | undefined): { hifz: number; tashkeel: number; tajweed: number } {
  if (!raw) return { hifz: 0, tashkeel: 0, tajweed: 0 };
  try {
    const p = JSON.parse(raw) as Record<string, unknown>;
    return {
      hifz: Number(p.hifz ?? p.errors_hifz ?? 0) || 0,
      tashkeel: Number(p.tashkeel ?? p.errors_tashkeel ?? 0) || 0,
      tajweed: Number(p.tajweed ?? p.errors_tajweed ?? 0) || 0,
    };
  } catch {
    return { hifz: 0, tashkeel: 0, tajweed: 0 };
  }
}

portalRoutes.get('/calendar', async (c) => {
  const user = c.get('user');
  const monthKey = currentMonthKey();

  const callerRow = await c.env.DB.prepare(
    `SELECT COALESCE(timezone, 'Africa/Cairo') AS timezone FROM users WHERE id = ?`
  )
    .bind(user.id)
    .first<{ timezone: string }>();

  let query = `
    SELECT
      s.id, s.title, s.teacher_id, s.student_id, s.room_slug, s.scheduled_at,
      COALESCE(s.duration_minutes, 30) AS duration_minutes,
      s.type, s.is_active,
      COALESCE(s.session_status, 'scheduled') AS session_status,
      s.reschedule_status, s.reschedule_note,
      t.name AS teacher_name,
      COALESCE(t.timezone, 'Africa/Cairo') AS teacher_timezone,
      stu.name AS student_name,
      COALESCE(stu.timezone, 'Africa/Cairo') AS student_timezone,
      COALESCE(st.fee_type, 'paid') AS fee_type,
      COALESCE(st.attendance_mode, 'offline') AS study_mode,
      CASE
        WHEN st.id IS NULL THEN 'none'
        WHEN st.fee_type = 'exempt' THEN 'exempt'
        WHEN EXISTS (
          SELECT 1 FROM student_payments sp
          WHERE sp.student_id = st.id AND sp.month = ?
        ) THEN 'paid'
        ELSE 'unpaid'
      END AS payment_status
    FROM online_sessions s
    LEFT JOIN users t ON t.id = s.teacher_id
    LEFT JOIN students st ON st.id = s.student_id
    LEFT JOIN users stu ON stu.id = st.user_id
  `;

  const binds: unknown[] = [monthKey];
  if (user.role === 'teacher') {
    query += ` WHERE s.teacher_id = ?`;
    binds.push(user.id);
  } else if (user.role === 'student' && user.studentId) {
    query += ` WHERE (s.student_id = ? OR s.student_id IS NULL)`;
    binds.push(user.studentId);
  }

  query += ` ORDER BY s.scheduled_at ASC LIMIT 200`;

  const res = await c.env.DB.prepare(query).bind(...binds).all();

  return ok(c, {
    user_timezone: callerRow?.timezone || 'Africa/Cairo',
    sessions: res.results,
  });
});

portalRoutes.post('/sessions', requireRole('teacher', 'admin'), async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as {
    title?: string;
    scheduled_at?: string;
    duration_minutes?: number;
    type?: 'class' | 'maqraa' | 'lesson';
    student_id?: number | null;
    teacher_id?: number | null;
    repeat_days?: number;
  };

  const title = body.title?.trim();
  const scheduledAt = body.scheduled_at?.trim();
  if (!title || !scheduledAt) {
    throw new AppError('يرجى إدخال عنوان الحصة والموعد', 400, 'INVALID_SESSION');
  }

  const startDate = new Date(scheduledAt);
  if (Number.isNaN(startDate.getTime())) {
    throw new AppError('تاريخ الحصة غير صالح', 400, 'INVALID_SESSION');
  }

  const teacherId = user.role === 'admin' && body.teacher_id ? Number(body.teacher_id) : user.id;
  const studentId = body.student_id ? Number(body.student_id) : null;
  const duration = Math.min(240, Math.max(15, Number(body.duration_minutes) || 30));
  const type = body.type && ['class', 'maqraa', 'lesson'].includes(body.type) ? body.type : 'class';
  const repeatDays = Math.min(90, Math.max(1, Math.floor(Number(body.repeat_days) || 1)));

  const stmt = c.env.DB.prepare(
    `INSERT INTO online_sessions (title, teacher_id, student_id, room_slug, scheduled_at, duration_minutes, type, is_active, session_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'scheduled')`
  );

  const firstSlug = `alwah-${crypto.randomUUID().split('-')[0]!}`;
  if (repeatDays === 1) {
    const ins = await stmt.bind(title, teacherId, studentId, firstSlug, scheduledAt, duration, type).run();
    void logAudit(c.env.DB, user, 'SCHEDULE_SESSION', 'online_sessions', ins.meta.last_row_id, `Scheduled: ${title}`);
    return ok(c, {
      id: ins.meta.last_row_id,
      room_slug: firstSlug,
      title,
      scheduled_at: scheduledAt,
      duration_minutes: duration,
      type,
      student_id: studentId,
      session_status: 'scheduled',
      created_count: 1,
    });
  }

  const batch = [];
  for (let i = 0; i < repeatDays; i++) {
    const dayIso = new Date(startDate.getTime() + i * 86_400_000).toISOString();
    const daySlug = i === 0 ? firstSlug : `alwah-${crypto.randomUUID().split('-')[0]!}`;
    batch.push(stmt.bind(title, teacherId, studentId, daySlug, dayIso, duration, type));
  }
  await c.env.DB.batch(batch);
  void logAudit(c.env.DB, user, 'SCHEDULE_RECURRING', 'online_sessions', firstSlug, `${title} x${repeatDays}`);

  return ok(c, {
    id: 0,
    room_slug: firstSlug,
    title,
    scheduled_at: scheduledAt,
    duration_minutes: duration,
    type,
    student_id: studentId,
    session_status: 'scheduled',
    created_count: repeatDays,
  });
});

portalRoutes.post('/sessions/:id/reschedule', async (c) => {
  const user = c.get('user');
  const sessionId = Number(c.req.param('id'));
  if (!Number.isFinite(sessionId) || sessionId <= 0) {
    throw new AppError('معرّف الحصة غير صالح', 400, 'INVALID_ID');
  }

  const body = (await c.req.json().catch(() => ({}))) as {
    new_scheduled_at?: string;
    note?: string;
  };

  const note = (body.note || '').trim().slice(0, 400);
  const newTime = (body.new_scheduled_at || '').trim();

  if (!newTime && !note) {
    throw new AppError('يرجى تحديد الموعد الجديد أو سبب طلب التأجيل', 400, 'MISSING_DATA');
  }

  const existing = await c.env.DB.prepare(
    `SELECT id, teacher_id, student_id, title FROM online_sessions WHERE id = ?`
  )
    .bind(sessionId)
    .first<{ id: number; teacher_id: number; student_id: number | null; title: string }>();

  if (!existing) {
    throw new AppError('الحصة غير موجودة', 404, 'SESSION_NOT_FOUND');
  }

  // Ownership / authorization guard (fixes IDOR)
  if (user.role === 'teacher' && existing.teacher_id !== user.id) {
    throw new AppError('لا يمكنك تعديل موعد حصة معلم آخر', 403, 'FORBIDDEN');
  }
  if (user.role === 'student' && existing.student_id !== null && existing.student_id !== user.studentId) {
    throw new AppError('لا يمكنك تعديل موعد حصة طالب آخر', 403, 'FORBIDDEN');
  }
  if (user.role === 'parent') {
    if (!existing.student_id) throw new AppError('لا تملك صلاحية تعديل هذه الحصة', 403, 'FORBIDDEN');
    const link = await c.env.DB.prepare(
      'SELECT 1 FROM parent_students WHERE parent_user_id = ? AND student_id = ?'
    )
      .bind(user.id, existing.student_id)
      .first();
    if (!link) throw new AppError('لا تملك صلاحية تعديل هذه الحصة', 403, 'FORBIDDEN');
  }

  if (user.role === 'teacher' || user.role === 'admin') {
    if (newTime) {
      await c.env.DB.prepare(
        `UPDATE online_sessions
         SET scheduled_at = ?, reschedule_status = 'approved', reschedule_note = ?
         WHERE id = ?`
      )
        .bind(newTime, note || 'تم تعديل الموعد بواسطة المعلم', sessionId)
        .run();
    } else {
      await c.env.DB.prepare(
        `UPDATE online_sessions SET reschedule_status = 'requested', reschedule_note = ? WHERE id = ?`
      )
        .bind(note, sessionId)
        .run();
    }
  } else {
    await c.env.DB.prepare(
      `UPDATE online_sessions SET reschedule_status = 'requested', reschedule_note = ? WHERE id = ?`
    )
      .bind(newTime ? `الموعد المقترح: ${newTime}${note ? ` — ${note}` : ''}` : note, sessionId)
      .run();

    await c.env.DB.prepare(
      `INSERT INTO portal_messages (sender_id, recipient_id, body) VALUES (?, ?, ?)`
    )
      .bind(
        user.id,
        existing.teacher_id,
        `طلب تغيير موعد حصة "${existing.title}": ${newTime || ''} ${note}`.trim()
      )
      .run();
  }

  void logAudit(c.env.DB, user, 'RESCHEDULE_SESSION', 'online_sessions', sessionId, note || newTime);
  return ok(c, { updated: true });
});

// Fixed HTTP 500 bug: maps to actual daily_recitations columns & joins quran_surahs on .number (not .id)
portalRoutes.get('/class-reports', async (c) => {
  const user = c.get('user');
  const studentIdParam = c.req.query('student_id');

  let query = `
    SELECT
      dr.id,
      dr.student_id,
      dr.teacher_id,
      dr.date AS recitation_date,
      dr.date,
      dr.lawh_surah,
      dr.lawh_from,
      dr.lawh_to,
      dr.lawh_grade,
      dr.lawh_range_label,
      dr.madi1_surah,
      dr.madi1_from,
      dr.madi1_to,
      dr.madi1_grade,
      dr.madi2_surah,
      dr.madi2_from,
      dr.madi2_to,
      dr.madi2_grade,
      dr.madi3_surah,
      dr.madi3_from,
      dr.madi3_to,
      dr.madi3_grade,
      dr.next_surah,
      dr.next_from,
      dr.next_to,
      dr.next_assignment,
      dr.errors_json,
      dr.notes,
      dr.created_at,
      u.name AS student_name,
      st.student_code,
      t.name AS teacher_name,
      s_lawh.name_ar AS lawh_surah_name,
      s_m1.name_ar AS madi1_surah_name,
      s_m2.name_ar AS madi2_surah_name,
      s_m3.name_ar AS madi3_surah_name,
      s_next.name_ar AS next_surah_name
    FROM daily_recitations dr
    JOIN students st ON st.id = dr.student_id
    JOIN users u ON u.id = st.user_id
    LEFT JOIN users t ON t.id = dr.teacher_id
    LEFT JOIN quran_surahs s_lawh ON s_lawh.number = dr.lawh_surah
    LEFT JOIN quran_surahs s_m1 ON s_m1.number = dr.madi1_surah
    LEFT JOIN quran_surahs s_m2 ON s_m2.number = dr.madi2_surah
    LEFT JOIN quran_surahs s_m3 ON s_m3.number = dr.madi3_surah
    LEFT JOIN quran_surahs s_next ON s_next.number = dr.next_surah
  `;

  const binds: unknown[] = [];
  const clauses: string[] = [];

  if (user.role === 'student') {
    if (!user.studentId) return ok(c, { reports: [] });
    clauses.push('dr.student_id = ?');
    binds.push(user.studentId);
  } else if (user.role === 'parent') {
    clauses.push('EXISTS (SELECT 1 FROM parent_students ps WHERE ps.parent_user_id = ? AND ps.student_id = dr.student_id)');
    binds.push(user.id);
    if (studentIdParam) {
      clauses.push('dr.student_id = ?');
      binds.push(Number(studentIdParam));
    }
  } else if (user.role === 'teacher') {
    clauses.push('(dr.teacher_id = ? OR EXISTS (SELECT 1 FROM classes cl WHERE cl.id = st.class_id AND cl.teacher_id = ?))');
    binds.push(user.id, user.id);
    if (studentIdParam) {
      clauses.push('dr.student_id = ?');
      binds.push(Number(studentIdParam));
    }
  } else if (studentIdParam) {
    clauses.push('dr.student_id = ?');
    binds.push(Number(studentIdParam));
  }

  if (clauses.length > 0) {
    query += ` WHERE ${clauses.join(' AND ')}`;
  }

  query += ` ORDER BY dr.date DESC, dr.id DESC LIMIT 60`;
  const res = await c.env.DB.prepare(query).bind(...binds).all<Record<string, unknown>>();

  const reports = res.results.map((r) => {
    const errs = parseErrorsJson(r.errors_json as string | null);
    return {
      ...r,
      // Backward-compatible aliases expected by ClassReportsPage
      section_type: r.lawh_surah ? 'lawh' : r.madi1_surah ? 'madi' : 'lawh',
      from_surah: r.lawh_surah ?? r.madi1_surah ?? null,
      from_ayah: r.lawh_from ?? r.madi1_from ?? null,
      to_surah: r.lawh_surah ?? r.madi1_surah ?? null,
      to_ayah: r.lawh_to ?? r.madi1_to ?? null,
      from_surah_name: r.lawh_surah_name ?? r.madi1_surah_name ?? null,
      to_surah_name: r.lawh_surah_name ?? r.madi1_surah_name ?? null,
      grade: r.lawh_grade ?? r.madi1_grade ?? null,
      errors_hifz: errs.hifz,
      errors_tashkeel: errs.tashkeel,
      errors_tajweed: errs.tajweed,
    };
  });

  return ok(c, { reports });
});

portalRoutes.patch('/class-reports/:id', requireRole('teacher', 'admin'), async (c) => {
  const user = c.get('user');
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('معرف التقرير غير صالح', 400, 'INVALID_ID');
  }
  const existing = await c.env.DB.prepare(
    `SELECT dr.id, dr.teacher_id, cl.teacher_id AS class_teacher_id
     FROM daily_recitations dr
     LEFT JOIN students st ON st.id = dr.student_id
     LEFT JOIN classes cl ON cl.id = st.class_id
     WHERE dr.id = ?`
  )
    .bind(id)
    .first<{ id: number; teacher_id: number | null; class_teacher_id: number | null }>();

  if (!existing) {
    throw new AppError('التقرير غير موجود', 404, 'NOT_FOUND');
  }
  if (user.role === 'teacher' && existing.teacher_id !== user.id && existing.class_teacher_id !== user.id) {
    throw new AppError('لا يمكنك تعديل تقرير طالب معلم آخر', 403, 'FORBIDDEN');
  }

  const body = (await c.req.json().catch(() => ({}))) as { notes?: string; grade?: string };
  const cleanGrade = (body.grade || '').trim();
  if (cleanGrade && !VALID_GRADES.has(cleanGrade)) {
    throw new AppError('التقدير غير صالح', 400, 'INVALID_GRADE');
  }

  await c.env.DB.prepare(
    `UPDATE daily_recitations
     SET notes = COALESCE(?, notes),
         lawh_grade = COALESCE(NULLIF(?, ''), lawh_grade)
     WHERE id = ?`
  )
    .bind(body.notes ?? null, cleanGrade, id)
    .run();

  void logAudit(c.env.DB, user, 'UPDATE_CLASS_REPORT', 'daily_recitations', id, cleanGrade || 'Updated notes');
  return ok(c, { updated: true });
});

portalRoutes.post('/help', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as { message?: string };
  const text = (body.message || '').trim().slice(0, 2000);
  if (!text) {
    throw new AppError('يرجى كتابة رسالتك أولاً', 400, 'EMPTY_MESSAGE');
  }

  const admin = await c.env.DB.prepare(
    `SELECT id, name, email FROM users WHERE role = 'admin' AND is_active = 1 ORDER BY id ASC LIMIT 1`
  ).first<{ id: number; name: string; email: string | null }>();

  if (admin) {
    await c.env.DB.prepare(
      `INSERT INTO portal_messages (sender_id, recipient_id, body) VALUES (?, ?, ?)`
    )
      .bind(user.id, admin.id, `[طلب دعم] ${text}`)
      .run();

    if (admin.email) {
      const emailTask = sendEmailNotification(c.env, {
        to: admin.email,
        subject: `رسالة دعم جديدة من ${user.name} — منصة ألواح`,
        html: buildMessageEmailHtml({
          recipientName: admin.name,
          senderName: user.name,
          senderRoleLabel: user.role === 'student' ? 'طالب' : user.role === 'teacher' ? 'معلم' : 'مستخدم',
          messageBody: text,
        }),
      });
      try {
        c.executionCtx.waitUntil(emailTask);
      } catch {
        void emailTask;
      }
    }
  }

  await c.env.DB.prepare(
    `INSERT INTO admin_notifications (type, title, message) VALUES ('support', ?, ?)`
  )
    .bind(`رسالة دعم من ${user.name}`, text)
    .run()
    .catch(() => {});

  return ok(c, { sent: true });
});

portalRoutes.get('/teacher-salary', requireRole('teacher', 'admin'), async (c) => {
  const user = c.get('user');

  const salariesRes = await c.env.DB.prepare(
    `SELECT id, month, base_salary, bonus, deductions, net_salary, status, paid_at, notes, created_at
     FROM staff_salaries
     WHERE user_id = ?
     ORDER BY month DESC, id DESC
     LIMIT 24`
  )
    .bind(user.id)
    .all();

  const advancesRes = await c.env.DB.prepare(
    `SELECT id, amount, reason, status, created_at
     FROM staff_advances
     WHERE user_id = ?
     ORDER BY id DESC
     LIMIT 20`
  )
    .bind(user.id)
    .all()
    .catch(() => ({ results: [] }));

  const sessionsCountRow = await c.env.DB.prepare(
    `SELECT
      COUNT(*) AS total_sessions,
      SUM(CASE WHEN COALESCE(session_status, 'scheduled') = 'completed' THEN 1 ELSE 0 END) AS completed_sessions
     FROM online_sessions
     WHERE teacher_id = ?`
  )
    .bind(user.id)
    .first<{ total_sessions: number; completed_sessions: number }>();

  return ok(c, {
    salaries: salariesRes.results,
    advances: advancesRes.results,
    session_stats: {
      total_sessions: sessionsCountRow?.total_sessions ?? 0,
      completed_sessions: sessionsCountRow?.completed_sessions ?? 0,
    },
  });
});

portalRoutes.post('/change-password', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as {
    current_password?: string;
    new_password?: string;
  };

  if (!body.new_password || body.new_password.length < 6) {
    throw new AppError('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل', 400, 'WEAK_PASSWORD');
  }

  const { hashPassword, verifyPassword } = await import('../utils/crypto');
  const row = await c.env.DB.prepare(`SELECT password_hash FROM users WHERE id = ?`)
    .bind(user.id)
    .first<{ password_hash: string | null }>();

  // Always verify current password if account already has one (fixes password-change bypass)
  if (row?.password_hash) {
    if (!body.current_password) {
      throw new AppError('يرجى إدخال كلمة المرور الحالية', 400, 'CURRENT_PASSWORD_REQUIRED');
    }
    const valid = await verifyPassword(body.current_password, row.password_hash);
    if (!valid) {
      throw new AppError('كلمة المرور الحالية غير صحيحة', 400, 'INVALID_PASSWORD');
    }
  }

  const newHash = await hashPassword(body.new_password);
  await c.env.DB.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`)
    .bind(newHash, user.id)
    .run();

  void logAudit(c.env.DB, user, 'CHANGE_PASSWORD', 'users', user.id, 'User changed account password');
  return ok(c, { changed: true });
});

portalRoutes.get('/audit-logs', requireRole('admin'), async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT * FROM audit_logs ORDER BY id DESC LIMIT 150`
  ).all();
  return ok(c, { logs: res.results });
});

portalRoutes.get('/backup', requireRole('admin'), async (c) => {
  const user = c.get('user');
  const [users, students, classes, recitations, programs, sources, entries] = await Promise.all([
    c.env.DB.prepare(`SELECT id, name, phone, email, role, branch, country, timezone FROM users`).all(),
    c.env.DB.prepare(`SELECT * FROM students`).all(),
    c.env.DB.prepare(`SELECT * FROM classes`).all(),
    c.env.DB.prepare(`SELECT * FROM daily_recitations ORDER BY id DESC LIMIT 500`).all(),
    c.env.DB.prepare(`SELECT * FROM scientific_programs`).all(),
    c.env.DB.prepare(`SELECT * FROM ai_knowledge_sources`).all(),
    c.env.DB.prepare(`SELECT * FROM ai_knowledge_entries`).all(),
  ]);

  await logAudit(c.env.DB, user, 'EXPORT_BACKUP', 'system', '', 'Full JSON backup downloaded');

  return ok(c, {
    exported_at: new Date().toISOString(),
    users: users.results,
    students: students.results,
    classes: classes.results,
    recitations: recitations.results,
    programs: programs.results,
    ai_knowledge_sources: sources.results,
    ai_knowledge_entries: entries.results,
  });
});

portalRoutes.patch('/sessions/:id/status', requireRole('teacher', 'admin'), async (c) => {
  const user = c.get('user');
  const sessionId = Number(c.req.param('id'));
  const body = (await c.req.json().catch(() => ({}))) as { status?: string };
  const status = body.status;
  if (!status || !['scheduled', 'running', 'completed', 'cancelled'].includes(status)) {
    throw new AppError('حالة الحصة غير صالحة', 400, 'INVALID_STATUS');
  }

  const existing = await c.env.DB.prepare('SELECT id, teacher_id FROM online_sessions WHERE id = ?')
    .bind(sessionId)
    .first<{ id: number; teacher_id: number | null }>();
  if (!existing) {
    throw new AppError('الحصة غير موجودة', 404, 'SESSION_NOT_FOUND');
  }
  if (user.role === 'teacher' && existing.teacher_id !== user.id) {
    throw new AppError('لا تملك صلاحية تعديل هذه الحصة', 403, 'FORBIDDEN');
  }

  await c.env.DB.prepare(
    `UPDATE online_sessions SET session_status = ?, is_active = ? WHERE id = ?`
  )
    .bind(status, status === 'cancelled' || status === 'completed' ? 0 : 1, sessionId)
    .run();

  void logAudit(c.env.DB, user, 'SESSION_STATUS', 'online_sessions', sessionId, `Status -> ${status}`);
  return ok(c, { updated: true, status });
});

portalRoutes.get('/timetable', async (c) => {
  const user = c.get('user');
  const teacherIdParam = c.req.query('teacher_id');
  let targetTeacherId =
    user.role === 'teacher'
      ? user.id
      : teacherIdParam
      ? Number(teacherIdParam)
      : null;

  if (user.role === 'student' && !targetTeacherId) {
    const stuRow = await c.env.DB.prepare(
      `SELECT c.teacher_id FROM students s LEFT JOIN classes c ON c.id = s.class_id WHERE s.user_id = ?`
    )
      .bind(user.id)
      .first<{ teacher_id: number | null }>();
    if (stuRow?.teacher_id) {
      targetTeacherId = stuRow.teacher_id;
    }
  }

  let query = `
    SELECT ta.id, ta.teacher_id, u.name AS teacher_name, ta.day_of_week, ta.from_time, ta.to_time, ta.branch
    FROM teacher_availability ta
    JOIN users u ON u.id = ta.teacher_id
  `;
  const binds: unknown[] = [];
  if (targetTeacherId) {
    query += ` WHERE ta.teacher_id = ?`;
    binds.push(targetTeacherId);
  }
  query += ` ORDER BY ta.teacher_id, ta.id ASC`;

  const res = await c.env.DB.prepare(query).bind(...binds).all();
  return ok(c, { slots: res.results });
});

portalRoutes.post('/timetable', requireRole('teacher', 'admin'), async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as {
    day_of_week?: string;
    from_time?: string;
    to_time?: string;
    branch?: string;
    teacher_id?: number;
  };

  if (!body.day_of_week || !body.from_time || !body.to_time) {
    throw new AppError('يرجى تحديد اليوم ووقت البداية والنهاية', 400, 'INVALID_SLOT');
  }

  const teacherId = user.role === 'admin' && body.teacher_id ? Number(body.teacher_id) : user.id;
  const branch = body.branch || user.branch || 'المنشأة الجديدة';

  const ins = await c.env.DB.prepare(
    `INSERT INTO teacher_availability (teacher_id, day_of_week, from_time, to_time, branch)
     VALUES (?, ?, ?, ?, ?)`
  )
    .bind(teacherId, body.day_of_week, body.from_time, body.to_time, branch)
    .run();

  return ok(c, { id: ins.meta.last_row_id });
});

portalRoutes.delete('/timetable/:id', requireRole('teacher', 'admin'), async (c) => {
  const user = c.get('user');
  const id = Number(c.req.param('id'));
  if (user.role === 'admin') {
    await c.env.DB.prepare(`DELETE FROM teacher_availability WHERE id = ?`).bind(id).run();
  } else {
    await c.env.DB.prepare(`DELETE FROM teacher_availability WHERE id = ? AND teacher_id = ?`)
      .bind(id, user.id)
      .run();
  }
  return ok(c, { deleted: true });
});

portalRoutes.get('/inbox/contacts', async (c) => {
  const user = c.get('user');
  let studentFilter = user.role === 'student' ? "AND u.role IN ('teacher', 'admin')" : '';
  const extraBinds: unknown[] = [];

  if (user.role === 'student') {
    const stuRow = await c.env.DB.prepare(
      `SELECT c.teacher_id FROM students s LEFT JOIN classes c ON c.id = s.class_id WHERE s.user_id = ?`
    )
      .bind(user.id)
      .first<{ teacher_id: number | null }>();
    if (stuRow?.teacher_id) {
      studentFilter = "AND (u.id = ? OR u.role = 'admin')";
      extraBinds.push(stuRow.teacher_id);
    }
  }

  const res = await c.env.DB.prepare(
    `SELECT
      u.id, u.name, u.role, u.branch, u.phone,
      (SELECT COUNT(*) FROM portal_messages pm WHERE pm.sender_id = u.id AND pm.recipient_id = ? AND pm.is_read = 0) AS unread_count,
      (SELECT pm2.body FROM portal_messages pm2
       WHERE (pm2.sender_id = u.id AND pm2.recipient_id = ?) OR (pm2.sender_id = ? AND pm2.recipient_id = u.id)
       ORDER BY pm2.id DESC LIMIT 1) AS last_message,
      (SELECT pm3.created_at FROM portal_messages pm3
       WHERE (pm3.sender_id = u.id AND pm3.recipient_id = ?) OR (pm3.sender_id = ? AND pm3.recipient_id = u.id)
       ORDER BY pm3.id DESC LIMIT 1) AS last_message_at
     FROM users u
     WHERE u.id != ? AND u.is_active = 1 ${studentFilter}
     ORDER BY last_message_at DESC NULLS LAST, u.role ASC, u.name ASC
     LIMIT 100`
  )
    .bind(user.id, user.id, user.id, user.id, user.id, user.id, ...extraBinds)
    .all();

  return ok(c, { contacts: res.results });
});

portalRoutes.get('/inbox/messages/:partnerId', async (c) => {
  const user = c.get('user');
  const partnerId = Number(c.req.param('partnerId'));
  if (!Number.isFinite(partnerId)) {
    throw new AppError('معرّف المستخدم غير صالح', 400, 'INVALID_PARTNER');
  }

  await c.env.DB.prepare(
    `UPDATE portal_messages SET is_read = 1 WHERE sender_id = ? AND recipient_id = ? AND is_read = 0`
  )
    .bind(partnerId, user.id)
    .run();

  const res = await c.env.DB.prepare(
    `SELECT id, sender_id, recipient_id, body, is_read, created_at
     FROM portal_messages
     WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)
     ORDER BY id ASC
     LIMIT 200`
  )
    .bind(user.id, partnerId, partnerId, user.id)
    .all();

  return ok(c, { messages: res.results });
});

portalRoutes.post('/inbox/messages', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as {
    recipient_id?: number;
    body?: string;
  };

  const recipientId = Number(body.recipient_id);
  const text = (body.body || '').trim().slice(0, 4000);
  if (!Number.isFinite(recipientId) || !text) {
    throw new AppError('يرجى تحديد المستلم وكتابة الرسالة', 400, 'INVALID_MESSAGE');
  }

  const recipientRow = await c.env.DB.prepare('SELECT id, name, email, role FROM users WHERE id = ?')
    .bind(recipientId)
    .first<{ id: number; name: string; email: string | null; role: string }>();

  if (user.role === 'student') {
    if (!recipientRow || (recipientRow.role !== 'teacher' && recipientRow.role !== 'admin')) {
      throw new AppError('يُسمح للطالب بمراسلة المعلمين والإدارة فقط', 403, 'FORBIDDEN');
    }
  }

  const ins = await c.env.DB.prepare(
    `INSERT INTO portal_messages (sender_id, recipient_id, body) VALUES (?, ?, ?)`
  )
    .bind(user.id, recipientId, text)
    .run();

  if (recipientRow?.role === 'admin') {
    await c.env.DB.prepare(
      `INSERT INTO admin_notifications (type, title, message) VALUES ('message', ?, ?)`
    )
      .bind(`رسالة جديدة من ${user.name}`, text.slice(0, 240))
      .run()
      .catch(() => {});
  }

  if (recipientRow?.email) {
    const roleLabel =
      user.role === 'student'
        ? 'طالب'
        : user.role === 'teacher'
          ? 'معلم'
          : user.role === 'parent'
            ? 'ولي أمر'
            : 'إدارة';
    const emailTask = sendEmailNotification(c.env, {
      to: recipientRow.email,
      subject: `رسالة جديدة من ${user.name} — منصة ألواح`,
      html: buildMessageEmailHtml({
        recipientName: recipientRow.name,
        senderName: user.name,
        senderRoleLabel: roleLabel,
        messageBody: text,
      }),
    });
    try {
      c.executionCtx.waitUntil(emailTask);
    } catch {
      void emailTask;
    }
  }

  return ok(c, {
    message: {
      id: ins.meta.last_row_id,
      sender_id: user.id,
      recipient_id: recipientId,
      body: text,
      is_read: 0,
      created_at: new Date().toISOString(),
    },
  });
});

portalRoutes.get('/profile', async (c) => {
  const user = c.get('user');
  const row = await c.env.DB.prepare(
    `SELECT id, name, phone, email, role, branch, country,
            COALESCE(timezone, 'Africa/Cairo') AS timezone,
            date_of_birth, gender, created_at
     FROM users WHERE id = ?`
  )
    .bind(user.id)
    .first<Record<string, unknown>>();

  if (!row) {
    throw new AppError('المستخدم غير موجود', 404, 'USER_NOT_FOUND');
  }

  const checks = [
    Boolean(row.phone),
    Boolean(row.date_of_birth),
    Boolean(row.gender),
    Boolean(row.timezone),
    Boolean(row.country),
  ];
  const completedCount = checks.filter(Boolean).length;
  const completionPercent = Math.round((completedCount / checks.length) * 100);

  return ok(c, {
    profile: row,
    completion_percent: completionPercent,
  });
});

portalRoutes.put('/profile', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as {
    name?: string;
    phone?: string;
    email?: string;
    country?: string;
    timezone?: string;
    date_of_birth?: string;
    gender?: string;
  };

  try {
    await c.env.DB.prepare(
      `UPDATE users
       SET name = COALESCE(NULLIF(?, ''), name),
           phone = COALESCE(NULLIF(?, ''), phone),
           email = COALESCE(NULLIF(?, ''), email),
           country = COALESCE(NULLIF(?, ''), country),
           timezone = COALESCE(NULLIF(?, ''), timezone),
           date_of_birth = COALESCE(NULLIF(?, ''), date_of_birth),
           gender = COALESCE(NULLIF(?, ''), gender)
       WHERE id = ?`
    )
      .bind(
        (body.name || '').trim(),
        (body.phone || '').trim(),
        (body.email || '').trim(),
        (body.country || '').trim(),
        (body.timezone || '').trim(),
        (body.date_of_birth || '').trim(),
        (body.gender || '').trim(),
        user.id
      )
      .run();
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('UNIQUE')) {
      throw new AppError('رقم الهاتف أو البريد الإلكتروني مستخدم بالفعل في حساب آخر', 409, 'DUPLICATE_CONTACT');
    }
    throw err;
  }

  void logAudit(c.env.DB, user, 'UPDATE_PROFILE', 'users', user.id, 'Updated profile details');
  return ok(c, { updated: true });
});
