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

export async function listOnlineSessions(db: D1Database) {
  const res = await db
    .prepare(
      `SELECT s.id, s.title, s.teacher_id, u.name AS teacher_name,
              s.room_slug, s.scheduled_at, s.type, s.is_active, s.created_at
       FROM online_sessions s
       LEFT JOIN users u ON u.id = s.teacher_id
       ORDER BY s.is_active DESC, s.scheduled_at DESC
       LIMIT 50`
    )
    .all();
  return res.results;
}

export async function getSessionBySlug(db: D1Database, roomSlug: string) {
  const row = await db
    .prepare(
      `SELECT s.id, s.title, s.teacher_id, u.name AS teacher_name,
              s.room_slug, s.scheduled_at, s.type, s.is_active, s.created_at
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
    .prepare('UPDATE online_sessions SET is_active = ? WHERE id = ?')
    .bind(isActive ? 1 : 0, sessionId)
    .run();
  if (res.meta.changes === 0) {
    throw new AppError('الحلقة غير موجودة', 404, 'SESSION_NOT_FOUND');
  }
}
