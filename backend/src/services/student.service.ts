import { AppError } from '../utils/response';

const GRADE_SCORE_MAP: Record<string, number> = {
  'امتياز': 100,
  'جيد جداً': 88,
  'جيد': 75,
  'مقبول': 62,
  'ضعيف (إعادة)': 40,
};

export async function getStudentOverview(db: D1Database, userId: number) {
  const profile = await db
    .prepare(
      `SELECT s.id, s.student_code, s.phone, s.parent_phone, s.current_surah, s.status,
              u.name, c.name AS class_name, c.schedule AS class_schedule,
              t.name AS teacher_name, qs.name_ar AS current_surah_name
       FROM students s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN classes c ON c.id = s.class_id
       LEFT JOIN users t ON t.id = c.teacher_id
       LEFT JOIN quran_surahs qs ON qs.number = s.current_surah
       WHERE s.user_id = ?`
    )
    .bind(userId)
    .first<{
      id: number;
      student_code: string;
      phone: string;
      parent_phone: string;
      current_surah: number;
      status: string;
      name: string;
      class_name: string | null;
      class_schedule: string | null;
      teacher_name: string | null;
      current_surah_name: string | null;
    }>();

  if (!profile) {
    throw new AppError('ملف الطالب غير موجود', 404, 'STUDENT_NOT_FOUND');
  }

  const completedSurahsRow = await db
    .prepare(
      `SELECT COUNT(DISTINCT surah_number) AS cnt
       FROM surah_exams
       WHERE student_id = ? AND passed = 1`
    )
    .bind(profile.id)
    .first<{ cnt: number }>();

  const gradesRows = await db
    .prepare('SELECT lawh_grade FROM daily_recitations WHERE student_id = ?')
    .bind(profile.id)
    .all<{ lawh_grade: string }>();

  let averageScore = 0;
  if (gradesRows.results.length > 0) {
    const sum = gradesRows.results.reduce(
      (acc, r) => acc + (GRADE_SCORE_MAP[r.lawh_grade] ?? 75),
      0
    );
    averageScore = Math.round(sum / gradesRows.results.length);
  }

  const latestRecitation = await db
    .prepare(
      `SELECT r.*, u.name AS teacher_name,
              s0.name_ar AS lawh_surah_name,
              s1.name_ar AS madi1_surah_name,
              s2.name_ar AS madi2_surah_name,
              s3.name_ar AS madi3_surah_name,
              sn0.name_ar AS next_surah_name,
              sn1.name_ar AS next_madi1_surah_name,
              sn2.name_ar AS next_madi2_surah_name,
              sn3.name_ar AS next_madi3_surah_name
       FROM daily_recitations r
       LEFT JOIN users u ON u.id = r.teacher_id
       LEFT JOIN quran_surahs s0 ON s0.number = r.lawh_surah
       LEFT JOIN quran_surahs s1 ON s1.number = r.madi1_surah
       LEFT JOIN quran_surahs s2 ON s2.number = r.madi2_surah
       LEFT JOIN quran_surahs s3 ON s3.number = r.madi3_surah
       LEFT JOIN quran_surahs sn0 ON sn0.number = r.next_surah
       LEFT JOIN quran_surahs sn1 ON sn1.number = r.next_madi1_surah
       LEFT JOIN quran_surahs sn2 ON sn2.number = r.next_madi2_surah
       LEFT JOIN quran_surahs sn3 ON sn3.number = r.next_madi3_surah
       WHERE r.student_id = ?
       ORDER BY r.date DESC, r.id DESC
       LIMIT 1`
    )
    .bind(profile.id)
    .first();

  const recitationsRes = await db
    .prepare(
      `SELECT r.*, u.name AS teacher_name,
              s0.name_ar AS lawh_surah_name,
              s1.name_ar AS madi1_surah_name,
              s2.name_ar AS madi2_surah_name,
              s3.name_ar AS madi3_surah_name
       FROM daily_recitations r
       LEFT JOIN users u ON u.id = r.teacher_id
       LEFT JOIN quran_surahs s0 ON s0.number = r.lawh_surah
       LEFT JOIN quran_surahs s1 ON s1.number = r.madi1_surah
       LEFT JOIN quran_surahs s2 ON s2.number = r.madi2_surah
       LEFT JOIN quran_surahs s3 ON s3.number = r.madi3_surah
       WHERE r.student_id = ?
       ORDER BY r.date DESC, r.id DESC
       LIMIT 50`
    )
    .bind(profile.id)
    .all();

  const exams = await db
    .prepare(
      `SELECT e.id, e.surah_number, qs.name_ar AS surah_name, e.difficulty, e.score, e.passed, e.created_at,
              u.name AS teacher_name
       FROM surah_exams e
       LEFT JOIN quran_surahs qs ON qs.number = e.surah_number
       LEFT JOIN users u ON u.id = e.teacher_id
       WHERE e.student_id = ?
       ORDER BY e.created_at DESC
       LIMIT 30`
    )
    .bind(profile.id)
    .all();

  return {
    profile,
    stats: {
      completed_surahs: completedSurahsRow?.cnt ?? 0,
      total_recitations: gradesRows.results.length,
      average_score: averageScore,
    },
    latest_recitation: latestRecitation ?? null,
    recitations: recitationsRes.results,
    exams: exams.results,
  };
}

export async function getStudentRecitations(
  db: D1Database,
  userId: number,
  dateFilter?: string
) {
  const student = await db
    .prepare('SELECT id FROM students WHERE user_id = ?')
    .bind(userId)
    .first<{ id: number }>();

  if (!student) {
    throw new AppError('ملف الطالب غير موجود', 404, 'STUDENT_NOT_FOUND');
  }

  if (dateFilter) {
    const res = await db
      .prepare(
        `SELECT r.*, u.name AS teacher_name,
                s0.name_ar AS lawh_surah_name,
                s1.name_ar AS madi1_surah_name,
                s2.name_ar AS madi2_surah_name,
                s3.name_ar AS madi3_surah_name
         FROM daily_recitations r
         LEFT JOIN users u ON u.id = r.teacher_id
         LEFT JOIN quran_surahs s0 ON s0.number = r.lawh_surah
         LEFT JOIN quran_surahs s1 ON s1.number = r.madi1_surah
         LEFT JOIN quran_surahs s2 ON s2.number = r.madi2_surah
         LEFT JOIN quran_surahs s3 ON s3.number = r.madi3_surah
         WHERE r.student_id = ? AND r.date = ?
         ORDER BY r.id DESC`
      )
      .bind(student.id, dateFilter)
      .all();
    return res.results;
  }

  const res = await db
    .prepare(
      `SELECT r.*, u.name AS teacher_name,
              s0.name_ar AS lawh_surah_name,
              s1.name_ar AS madi1_surah_name,
              s2.name_ar AS madi2_surah_name,
              s3.name_ar AS madi3_surah_name
       FROM daily_recitations r
       LEFT JOIN users u ON u.id = r.teacher_id
       LEFT JOIN quran_surahs s0 ON s0.number = r.lawh_surah
       LEFT JOIN quran_surahs s1 ON s1.number = r.madi1_surah
       LEFT JOIN quran_surahs s2 ON s2.number = r.madi2_surah
       LEFT JOIN quran_surahs s3 ON s3.number = r.madi3_surah
       WHERE r.student_id = ?
       ORDER BY r.date DESC, r.id DESC
       LIMIT 50`
    )
    .bind(student.id)
    .all();
  return res.results;
}
