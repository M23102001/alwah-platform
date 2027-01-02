import { AppError } from '../utils/response';

function generateRoomSlug(title: string): string {
  const randomPart = crypto.randomUUID().split('-')[0]!;
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);
  return `alwah-${ascii || 'session'}-${randomPart}`;
}

export async function ensureSessionInvitationsTable(db: D1Database) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS session_invitations (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         session_id INTEGER NOT NULL,
         student_id INTEGER NOT NULL,
         created_at TEXT DEFAULT (datetime('now')),
         UNIQUE(session_id, student_id)
       )`
    )
    .run();
}

export async function ensureTodayWeeklySessions(db: D1Database) {
  try {
    const cairoNow = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const todayCairo = cairoNow.toISOString().slice(0, 10);
    const dow = cairoNow.getUTCDay();
    const fixed = await db
      .prepare(
        'SELECT id, teacher_id, title, time_utc, last_generated_date FROM weekly_fixed_sessions WHERE is_enabled = 1 AND day_of_week = ?'
      )
      .bind(dow)
      .all<{
        id: number;
        teacher_id: number;
        title: string;
        time_utc: string | null;
        last_generated_date: string | null;
      }>();
    for (const w of fixed.results || []) {
      if (w.last_generated_date === todayCairo) continue;
      const slug = `alwah-weekly-${w.id}-${todayCairo}`;
      const scheduledAt = `${todayCairo}T${w.time_utc || '19:00:00'}.000Z`;
      await db
        .prepare(
          "INSERT OR IGNORE INTO online_sessions (title, teacher_id, room_slug, scheduled_at, type, is_active, session_status) VALUES (?, ?, ?, ?, 'class', 1, 'scheduled')"
        )
        .bind(w.title, w.teacher_id, slug, scheduledAt)
        .run();
      await db
        .prepare('UPDATE weekly_fixed_sessions SET last_generated_date = ? WHERE id = ?')
        .bind(todayCairo, w.id)
        .run();
    }
  } catch {
    // Non-fatal: table may be empty or absent in test environments
  }
}

export async function listOnlineSessions(
  db: D1Database,
  user?: { id: number; role: string; studentId?: number }
) {
  await ensureTodayWeeklySessions(db);

  if (user?.role === 'student' && user.studentId) {
    const res = await db
      .prepare(
        `SELECT s.id, s.title, s.teacher_id, u.name AS teacher_name,
                s.room_slug, s.scheduled_at, s.type, s.is_active, s.created_at,
                s.transport, s.moq_room
         FROM online_sessions s
         LEFT JOIN users u ON u.id = s.teacher_id
         WHERE s.is_active = 1 AND (
           EXISTS (SELECT 1 FROM session_invitations si WHERE si.session_id = s.id AND si.student_id = ?)
           OR s.student_id = ?
           OR (
             NOT EXISTS (SELECT 1 FROM session_invitations si2 WHERE si2.session_id = s.id)
             AND s.student_id IS NULL
           )
         )
         ORDER BY s.is_active DESC, s.scheduled_at DESC
         LIMIT 50`
      )
      .bind(user.studentId, user.studentId)
      .all();
    return res.results;
  }

  const whereClause = user?.role === 'teacher' ? 'WHERE s.is_active = 1' : '';
  const res = await db
    .prepare(
      `SELECT s.id, s.title, s.teacher_id, u.name AS teacher_name,
              s.room_slug, s.scheduled_at, s.type, s.is_active, s.created_at,
              s.transport, s.moq_room
       FROM online_sessions s
       LEFT JOIN users u ON u.id = s.teacher_id
       ${whereClause}
       ORDER BY s.is_active DESC, s.scheduled_at DESC
       LIMIT 50`
    )
    .all();
  return res.results;
}

export async function inviteStudentsToSession(
  db: D1Database,
  slug: string,
  senderUserId: number,
  studentIds: number[]
) {
  const session = (await getSessionBySlug(db, slug)) as { id: number; title: string; room_slug: string };

  let invitedCount = 0;
  for (const stuId of studentIds) {
    if (!Number.isFinite(stuId) || stuId <= 0) continue;
    await db
      .prepare(`INSERT OR IGNORE INTO session_invitations (session_id, student_id) VALUES (?, ?)`)
      .bind(session.id, stuId)
      .run();
    invitedCount++;

    const stuRow = await db
      .prepare(`SELECT user_id FROM students WHERE id = ?`)
      .bind(stuId)
      .first<{ user_id: number }>();
    if (stuRow?.user_id) {
      await db
        .prepare(`INSERT INTO portal_messages (sender_id, recipient_id, body) VALUES (?, ?, ?)`)
        .bind(
          senderUserId,
          stuRow.user_id,
          `دعوة لحضور حلقة: ${session.title} — ادخل من هنا: /session/${session.room_slug}`
        )
        .run()
        .catch(() => {});
    }
  }
  return { invited: invitedCount };
}

export async function getSessionBySlug(db: D1Database, roomSlug: string) {
  const row = await db
    .prepare(
      `SELECT s.id, s.title, s.teacher_id, u.name AS teacher_name,
              s.room_slug, s.scheduled_at, s.type, s.is_active, s.created_at,
              s.transport, s.moq_room
       FROM online_sessions s
       LEFT JOIN users u ON u.id = s.teacher_id
       WHERE s.room_slug = ?`
    )
    .bind(roomSlug)
    .first();

  if (!row) {
    throw new AppError('الحلقة غير موجودة', 404, 'SESSION_NOT_FOUND');
  }
  return row;
}

export async function createOnlineSession(
  db: D1Database,
  teacherId: number,
  input: { title: string; scheduled_at: string; type: 'class' | 'maqraa' | 'lesson' }
) {
  const slug = generateRoomSlug(input.title);
  const res = await db
    .prepare(
      `INSERT INTO online_sessions (title, teacher_id, room_slug, scheduled_at, type, is_active)
       VALUES (?, ?, ?, ?, ?, 1)`
    )
    .bind(input.title, teacherId, slug, input.scheduled_at, input.type)
    .run();

  return {
    id: res.meta.last_row_id,
    room_slug: slug,
    ...input,
    is_active: 1,
  };
}

export async function toggleSessionActive(
  db: D1Database,
  sessionId: number,
  isActive: boolean
) {
  const res = await db
    .prepare('UPDATE online_sessions SET is_active = ?, session_status = ? WHERE id = ?')
    .bind(isActive ? 1 : 0, isActive ? 'scheduled' : 'completed', sessionId)
    .run();
  if (res.meta.changes === 0) {
    throw new AppError('الحلقة غير موجودة', 404, 'SESSION_NOT_FOUND');
  }
}
