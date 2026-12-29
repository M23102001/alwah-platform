import { getSurahByNumber } from './quran.service';
import { AppError } from '../utils/response';

export interface TeacherStudentItem {
  id: number;
  user_id: number;
  name: string;
  student_code: string;
  phone: string;
  parent_phone: string;
  current_surah: number;
  current_surah_name: string | null;
  latest_lawh_from: number | null;
  latest_lawh_to: number | null;
  status: string;
  attendance_mode: 'online' | 'offline';
  fee_type: 'paid' | 'exempt';
  monthly_fee: number;
  class_id: number | null;
  class_name: string | null;
  age: number | null;
  education_stage: string | null;
  education_type: 'azhar' | 'general' | null;
  country: string | null;
  governorate: string | null;
  village: string | null;
}

export async function listClassesForTeacher(db: D1Database) {
  const res = await db
    .prepare('SELECT id, name, schedule FROM classes ORDER BY name ASC')
    .all<{ id: number; name: string; schedule: string }>();
  return res.results;
}

export async function listAllStudentsForTeacher(
  db: D1Database,
  search?: string,
  classId?: number,
  branch?: string
): Promise<TeacherStudentItem[]> {
  const conditions = ['u.is_active = 1'];
  const binds: Array<string | number> = [];

  if (branch && (branch === 'المنشأة الجديدة' || branch === 'تاج العجم')) {
    conditions.push('s.branch = ?');
    binds.push(branch);
  }

  const q = search?.trim();
  if (q && q.length > 0) {
    const like = `%${q}%`;
    conditions.push('(u.name LIKE ? OR s.student_code LIKE ? OR s.phone LIKE ?)');
    binds.push(like, like, like);
  }

  if (classId && Number.isInteger(classId) && classId > 0) {
    conditions.push('s.class_id = ?');
    binds.push(classId);
  }

  const sql = `SELECT s.id, s.user_id, u.name, s.student_code, s.family_code, s.branch, s.phone, s.parent_phone,
                      s.current_surah, qs.name_ar AS current_surah_name, s.status,
                      (SELECT dr.lawh_from FROM daily_recitations dr WHERE dr.student_id = s.id AND dr.lawh_surah = s.current_surah ORDER BY dr.date DESC, dr.id DESC LIMIT 1) AS latest_lawh_from,
                      (SELECT dr.lawh_to FROM daily_recitations dr WHERE dr.student_id = s.id AND dr.lawh_surah = s.current_surah ORDER BY dr.date DESC, dr.id DESC LIMIT 1) AS latest_lawh_to,
                      s.attendance_mode, s.fee_type, s.monthly_fee, s.class_id, c.name AS class_name,
                      s.age, s.education_stage, s.education_type, s.country, s.governorate, s.village
               FROM students s
               JOIN users u ON u.id = s.user_id
               LEFT JOIN classes c ON c.id = s.class_id
               LEFT JOIN quran_surahs qs ON qs.number = s.current_surah
               WHERE ${conditions.join(' AND ')}
               ORDER BY u.name ASC
               LIMIT 500`;

  const stmt = db.prepare(sql);
  const res = binds.length > 0 ? await stmt.bind(...binds).all<TeacherStudentItem>() : await stmt.all<TeacherStudentItem>();
  return res.results;
}

async function validateAyahRange(
  db: D1Database,
  surahNumber: number,
  fromAyah: number,
  toAyah: number,
  label: string
) {
  const surah = await getSurahByNumber(db, surahNumber);
  if (fromAyah < 1 || toAyah < fromAyah || toAyah > surah.ayah_count) {
    throw new AppError(
      `نطاق الآيات في ${label} غير صحيح (سورة ${surah.name_ar} تحتوي على ${surah.ayah_count} آية)`,
      400,
      'INVALID_AYAH_RANGE'
    );
  }
  return surah;
}

export async function createDailyRecitation(
  db: D1Database,
  teacherId: number,
  input: {
    student_id: number;
    date: string;
    lawh_surah?: number | null;
    lawh_from?: number | null;
    lawh_to?: number | null;
    lawh_grade?: string | null;
    madi1_surah?: number | null;
    madi1_from?: number | null;
    madi1_to?: number | null;
    madi1_grade?: string | null;
    madi2_surah?: number | null;
    madi2_from?: number | null;
    madi2_to?: number | null;
    madi2_grade?: string | null;
    madi3_surah?: number | null;
    madi3_from?: number | null;
    madi3_to?: number | null;
    madi3_grade?: string | null;
    next_surah?: number | null;
    next_from?: number | null;
    next_to?: number | null;
    next_madi1_surah?: number | null;
    next_madi1_from?: number | null;
    next_madi1_to?: number | null;
    next_madi2_surah?: number | null;
    next_madi2_from?: number | null;
    next_madi2_to?: number | null;
    next_madi3_surah?: number | null;
    next_madi3_from?: number | null;
    next_madi3_to?: number | null;
    next_assignment?: string;
    lawh_range_label?: string | null;
    madi1_range_label?: string | null;
    madi2_range_label?: string | null;
    madi3_range_label?: string | null;
    next_lawh_range_label?: string | null;
    next_madi1_range_label?: string | null;
    next_madi2_range_label?: string | null;
    next_madi3_range_label?: string | null;
    range_label?: string | null;
    slot_errors?: {
      hifz: number;
      tashkeel: number;
      tajweed: number;
      score_pct: number;
    };
    notes?: string;
  }
) {
  const student = await db
    .prepare('SELECT id FROM students WHERE id = ?')
    .bind(input.student_id)
    .first<{ id: number }>();
  if (!student) {
    throw new AppError('الطالب غير موجود', 404, 'STUDENT_NOT_FOUND');
  }

  let lawhSurah: { number: number; name_ar: string; ayah_count: number } | null = null;
  if (input.lawh_surah && input.lawh_from && input.lawh_to) {
    lawhSurah = await validateAyahRange(
      db,
      input.lawh_surah,
      input.lawh_from,
      input.lawh_to,
      'اللوح'
    );
  }

  if (input.madi1_surah && input.madi1_from && input.madi1_to) {
    await validateAyahRange(db, input.madi1_surah, input.madi1_from, input.madi1_to, 'ماضي 1');
  }
  if (input.madi2_surah && input.madi2_from && input.madi2_to) {
    await validateAyahRange(db, input.madi2_surah, input.madi2_from, input.madi2_to, 'ماضي 2');
  }
  if (input.madi3_surah && input.madi3_from && input.madi3_to) {
    await validateAyahRange(db, input.madi3_surah, input.madi3_from, input.madi3_to, 'ماضي 3');
  }

  const result = await db
    .prepare(
      `INSERT INTO daily_recitations (
        student_id, teacher_id, date,
        lawh_surah, lawh_from, lawh_to, lawh_grade, lawh_range_label,
        madi1_surah, madi1_from, madi1_to, madi1_grade, madi1_range_label,
        madi2_surah, madi2_from, madi2_to, madi2_grade, madi2_range_label,
        madi3_surah, madi3_from, madi3_to, madi3_grade, madi3_range_label,
        next_surah, next_from, next_to, next_lawh_range_label,
        next_madi1_surah, next_madi1_from, next_madi1_to, next_madi1_range_label,
        next_madi2_surah, next_madi2_from, next_madi2_to, next_madi2_range_label,
        next_madi3_surah, next_madi3_from, next_madi3_to, next_madi3_range_label,
        next_assignment, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      input.student_id,
      teacherId,
      input.date,
      input.lawh_surah ?? null,
      input.lawh_from ?? null,
      input.lawh_to ?? null,
      input.lawh_grade ?? null,
      input.lawh_range_label ?? null,
      input.madi1_surah ?? null,
      input.madi1_from ?? null,
      input.madi1_to ?? null,
      input.madi1_grade ?? null,
      input.madi1_range_label ?? null,
      input.madi2_surah ?? null,
      input.madi2_from ?? null,
      input.madi2_to ?? null,
      input.madi2_grade ?? null,
      input.madi2_range_label ?? null,
      input.madi3_surah ?? null,
      input.madi3_from ?? null,
      input.madi3_to ?? null,
      input.madi3_grade ?? null,
      input.madi3_range_label ?? null,
      input.next_surah ?? null,
      input.next_from ?? null,
      input.next_to ?? null,
      input.next_lawh_range_label ?? null,
      input.next_madi1_surah ?? null,
      input.next_madi1_from ?? null,
      input.next_madi1_to ?? null,
      input.next_madi1_range_label ?? null,
      input.next_madi2_surah ?? null,
      input.next_madi2_from ?? null,
      input.next_madi2_to ?? null,
      input.next_madi2_range_label ?? null,
      input.next_madi3_surah ?? null,
      input.next_madi3_from ?? null,
      input.next_madi3_to ?? null,
      input.next_madi3_range_label ?? null,
      input.next_assignment ?? null,
      input.notes ?? null
    )
    .run();

  // Update student's current_surah only when lawh was actually recited
  if (input.lawh_surah) {
    await db
      .prepare('UPDATE students SET current_surah = ? WHERE id = ?')
      .bind(input.lawh_surah, input.student_id)
      .run();
  }

  const reachedEndOfSurah = Boolean(lawhSurah && input.lawh_to === lawhSurah.ayah_count);

  return {
    id: result.meta.last_row_id,
    reached_end_of_surah: reachedEndOfSurah,
    surah_number: lawhSurah?.number ?? 0,
    surah_name: lawhSurah?.name_ar ?? '',
  };
}

export async function getStudentRecentRecitations(db: D1Database, studentId: number) {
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
       LIMIT 20`
    )
    .bind(studentId)
    .all();
  return res.results;
}

export async function getDailyAttendance(db: D1Database, date: string, classId?: number) {
  const conditions = ["u.is_active = 1", "s.status = 'active'"];
  const binds: Array<string | number> = [date];

  if (classId && Number.isInteger(classId) && classId > 0) {
    conditions.push('s.class_id = ?');
    binds.push(classId);
  }

  const rows = await db
    .prepare(
      `SELECT s.id AS student_id, u.name, s.student_code, s.phone, s.parent_phone,
              s.attendance_mode, c.name AS class_name,
              qs.name_ar AS current_surah_name,
              r.id AS recitation_id, r.lawh_grade, r.lawh_from, r.lawh_to,
              ls.name_ar AS lawh_surah_name, r.next_assignment
       FROM students s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN classes c ON c.id = s.class_id
       LEFT JOIN quran_surahs qs ON qs.number = s.current_surah
       LEFT JOIN daily_recitations r ON r.id = (
         SELECT id FROM daily_recitations dr
         WHERE dr.student_id = s.id AND dr.date = ?
         ORDER BY dr.id DESC LIMIT 1
       )
       LEFT JOIN quran_surahs ls ON ls.number = r.lawh_surah
       WHERE ${conditions.join(' AND ')}
       ORDER BY u.name ASC`
    )
    .bind(...binds)
    .all<{
      student_id: number;
      name: string;
      student_code: string;
      phone: string;
      parent_phone: string;
      attendance_mode: 'online' | 'offline';
      class_name: string | null;
      current_surah_name: string | null;
      recitation_id: number | null;
      lawh_grade: string | null;
      lawh_from: number | null;
      lawh_to: number | null;
      lawh_surah_name: string | null;
      next_assignment: string | null;
    }>();

  const present = rows.results.filter((r) => r.recitation_id !== null);
  const absent = rows.results.filter((r) => r.recitation_id === null);
  const total = rows.results.length;
  const attendanceRate = total > 0 ? Math.round((present.length / total) * 100) : 0;

  return {
    date,
    total_students: total,
    present_count: present.length,
    absent_count: absent.length,
    attendance_rate: attendanceRate,
    present,
    absent,
  };
}

export async function saveRecitationSlot(
  db: D1Database,
  teacherId: number,
  input: {
    student_id: number;
    date: string;
    slot: 'lawh' | 'madi1' | 'madi2' | 'madi3' | 'next' | 'notes';
    surah?: number | null;
    from?: number | null;
    to?: number | null;
    grade?: string | null;
    next_surah?: number | null;
    next_from?: number | null;
    next_to?: number | null;
    next_madi1_surah?: number | null;
    next_madi1_from?: number | null;
    next_madi1_to?: number | null;
    next_madi2_surah?: number | null;
    next_madi2_from?: number | null;
    next_madi2_to?: number | null;
    next_madi3_surah?: number | null;
    next_madi3_from?: number | null;
    next_madi3_to?: number | null;
    next_assignment?: string;
    lawh_range_label?: string | null;
    madi1_range_label?: string | null;
    madi2_range_label?: string | null;
    madi3_range_label?: string | null;
    next_lawh_range_label?: string | null;
    next_madi1_range_label?: string | null;
    next_madi2_range_label?: string | null;
    next_madi3_range_label?: string | null;
    range_label?: string | null;
    slot_errors?: {
      hifz: number;
      tashkeel: number;
      tajweed: number;
      score_pct: number;
    };
    notes?: string;
  }
) {
  const student = await db
    .prepare('SELECT id FROM students WHERE id = ?')
    .bind(input.student_id)
    .first<{ id: number }>();
  if (!student) {
    throw new AppError('الطالب غير موجود', 404, 'STUDENT_NOT_FOUND');
  }

  let reachedEndOfSurah = false;
  let surahName = '';
  let surahNumber = input.surah ?? 114;

  if (input.slot === 'lawh' || input.slot === 'madi1' || input.slot === 'madi2' || input.slot === 'madi3') {
    if (!input.surah || !input.from || !input.to || !input.grade) {
      throw new AppError('يرجى تحديد السورة والآيات والتقدير', 400, 'VALIDATION_ERROR');
    }
    const labelMap = { lawh: 'اللوح', madi1: 'ماضي 1', madi2: 'ماضي 2', madi3: 'ماضي 3' };
    const surahMeta = await validateAyahRange(
      db,
      input.surah,
      input.from,
      input.to,
      labelMap[input.slot]
    );
    surahName = surahMeta.name_ar;
    surahNumber = surahMeta.number;
    if (input.slot === 'lawh') {
      reachedEndOfSurah = input.to === surahMeta.ayah_count;
    }
  }

  const existing = await db
    .prepare('SELECT id, errors_json FROM daily_recitations WHERE student_id = ? AND date = ? ORDER BY id DESC LIMIT 1')
    .bind(input.student_id, input.date)
    .first<{ id: number; errors_json: string | null }>();

  let recitationId = existing?.id;

  if (!recitationId) {
    const insertRes = await db
      .prepare('INSERT INTO daily_recitations (student_id, teacher_id, date) VALUES (?, ?, ?)')
      .bind(input.student_id, teacherId, input.date)
      .run();
    recitationId = Number(insertRes.meta.last_row_id);
  }

  if (input.slot_errors && (input.slot === 'lawh' || input.slot === 'madi1' || input.slot === 'madi2' || input.slot === 'madi3')) {
    let parsedErrors: Record<string, unknown> = {};
    try {
      if (existing?.errors_json) parsedErrors = JSON.parse(existing.errors_json) as Record<string, unknown>;
    } catch {
      parsedErrors = {};
    }
    parsedErrors[input.slot] = input.slot_errors;
    await db
      .prepare('UPDATE daily_recitations SET errors_json = ? WHERE id = ?')
      .bind(JSON.stringify(parsedErrors), recitationId)
      .run();
  }

  if (input.slot === 'lawh') {
    await db
      .prepare(
        `UPDATE daily_recitations
         SET teacher_id = ?, lawh_surah = ?, lawh_from = ?, lawh_to = ?, lawh_grade = ?, lawh_range_label = ?
         WHERE id = ?`
      )
      .bind(teacherId, input.surah!, input.from!, input.to!, input.grade!, input.range_label ?? null, recitationId)
      .run();

    await db
      .prepare('UPDATE students SET current_surah = ? WHERE id = ?')
      .bind(input.surah!, input.student_id)
      .run();
  } else if (input.slot === 'madi1') {
    await db
      .prepare(
        `UPDATE daily_recitations
         SET teacher_id = ?, madi1_surah = ?, madi1_from = ?, madi1_to = ?, madi1_grade = ?, madi1_range_label = ?
         WHERE id = ?`
      )
      .bind(teacherId, input.surah!, input.from!, input.to!, input.grade!, input.range_label ?? null, recitationId)
      .run();
  } else if (input.slot === 'madi2') {
    await db
      .prepare(
        `UPDATE daily_recitations
         SET teacher_id = ?, madi2_surah = ?, madi2_from = ?, madi2_to = ?, madi2_grade = ?, madi2_range_label = ?
         WHERE id = ?`
      )
      .bind(teacherId, input.surah!, input.from!, input.to!, input.grade!, input.range_label ?? null, recitationId)
      .run();
  } else if (input.slot === 'madi3') {
    await db
      .prepare(
        `UPDATE daily_recitations
         SET teacher_id = ?, madi3_surah = ?, madi3_from = ?, madi3_to = ?, madi3_grade = ?, madi3_range_label = ?
         WHERE id = ?`
      )
      .bind(teacherId, input.surah!, input.from!, input.to!, input.grade!, input.range_label ?? null, recitationId)
      .run();
  } else if (input.slot === 'next') {
    const parts: string[] = [];
    if (input.next_surah && input.next_from && input.next_to) {
      const nextMeta = await validateAyahRange(
        db,
        input.next_surah,
        input.next_from,
        input.next_to,
        'اللوح الجديد'
      );
      parts.push(
        input.next_lawh_range_label
          ? `اللوح: ${input.next_lawh_range_label}`
          : `اللوح: ${nextMeta.name_ar} (${input.next_from}-${input.next_to})`
      );
    }
    if (input.next_madi1_surah && input.next_madi1_from && input.next_madi1_to) {
      const m1 = await validateAyahRange(
        db,
        input.next_madi1_surah,
        input.next_madi1_from,
        input.next_madi1_to,
        'ماضي 1 الجديد'
      );
      parts.push(
        input.next_madi1_range_label
          ? `ماضي 1: ${input.next_madi1_range_label}`
          : `ماضي 1: ${m1.name_ar} (${input.next_madi1_from}-${input.next_madi1_to})`
      );
    }
    if (input.next_madi2_surah && input.next_madi2_from && input.next_madi2_to) {
      const m2 = await validateAyahRange(
        db,
        input.next_madi2_surah,
        input.next_madi2_from,
        input.next_madi2_to,
        'ماضي 2 الجديد'
      );
      parts.push(
        input.next_madi2_range_label
          ? `ماضي 2: ${input.next_madi2_range_label}`
          : `ماضي 2: ${m2.name_ar} (${input.next_madi2_from}-${input.next_madi2_to})`
      );
    }
    if (input.next_madi3_surah && input.next_madi3_from && input.next_madi3_to) {
      const m3 = await validateAyahRange(
        db,
        input.next_madi3_surah,
        input.next_madi3_from,
        input.next_madi3_to,
        'ماضي 3 الجديد'
      );
      parts.push(
        input.next_madi3_range_label
          ? `ماضي 3: ${input.next_madi3_range_label}`
          : `ماضي 3: ${m3.name_ar} (${input.next_madi3_from}-${input.next_madi3_to})`
      );
    }
    const summary = input.next_assignment?.trim() || parts.join(' | ');
    await db
      .prepare(
        `UPDATE daily_recitations
         SET teacher_id = ?,
             next_surah = ?, next_from = ?, next_to = ?,
             next_madi1_surah = ?, next_madi1_from = ?, next_madi1_to = ?,
             next_madi2_surah = ?, next_madi2_from = ?, next_madi2_to = ?,
             next_madi3_surah = ?, next_madi3_from = ?, next_madi3_to = ?,
             next_lawh_range_label = ?, next_madi1_range_label = ?,
             next_madi2_range_label = ?, next_madi3_range_label = ?,
             next_assignment = ?
         WHERE id = ?`
      )
      .bind(
        teacherId,
        input.next_surah ?? null,
        input.next_from ?? null,
        input.next_to ?? null,
        input.next_madi1_surah ?? null,
        input.next_madi1_from ?? null,
        input.next_madi1_to ?? null,
        input.next_madi2_surah ?? null,
        input.next_madi2_from ?? null,
        input.next_madi2_to ?? null,
        input.next_madi3_surah ?? null,
        input.next_madi3_from ?? null,
        input.next_madi3_to ?? null,
        input.next_lawh_range_label ?? null,
        input.next_madi1_range_label ?? null,
        input.next_madi2_range_label ?? null,
        input.next_madi3_range_label ?? null,
        summary || null,
        recitationId
      )
      .run();
  } else if (input.slot === 'notes') {
    await db
      .prepare('UPDATE daily_recitations SET teacher_id = ?, notes = ? WHERE id = ?')
      .bind(teacherId, input.notes?.trim() || null, recitationId)
      .run();
  }

  return {
    id: recitationId,
    slot: input.slot,
    reached_end_of_surah: reachedEndOfSurah,
    surah_number: surahNumber,
    surah_name: surahName,
  };
}

export async function getStudentDueAndToday(db: D1Database, studentId: number, date: string) {
  const todayRow = await db
    .prepare(
      `SELECT r.*, s0.name_ar AS lawh_surah_name,
              s1.name_ar AS madi1_surah_name,
              s2.name_ar AS madi2_surah_name,
              s3.name_ar AS madi3_surah_name
       FROM daily_recitations r
       LEFT JOIN quran_surahs s0 ON s0.number = r.lawh_surah
       LEFT JOIN quran_surahs s1 ON s1.number = r.madi1_surah
       LEFT JOIN quran_surahs s2 ON s2.number = r.madi2_surah
       LEFT JOIN quran_surahs s3 ON s3.number = r.madi3_surah
       WHERE r.student_id = ? AND r.date = ?
       ORDER BY r.id DESC LIMIT 1`
    )
    .bind(studentId, date)
    .first();

  const lastRow = await db
    .prepare(
      `SELECT r.*, s0.name_ar AS lawh_surah_name, sn.name_ar AS next_surah_name
       FROM daily_recitations r
       LEFT JOIN quran_surahs s0 ON s0.number = r.lawh_surah
       LEFT JOIN quran_surahs sn ON sn.number = r.next_surah
       WHERE r.student_id = ? AND r.date < ?
       ORDER BY r.date DESC, r.id DESC LIMIT 1`
    )
    .bind(studentId, date)
    .first();

  return {
    today_recitation: todayRow ?? null,
    last_recitation: lastRow ?? null,
  };
}

export async function updateStudentForTeacher(
  db: D1Database,
  studentId: number,
  input: {
    name?: string;
    phone?: string;
    parent_phone?: string;
    class_id?: number | null;
    family_code?: string | null;
    branch?: 'المنشأة الجديدة' | 'تاج العجم';
    current_surah?: number;
    attendance_mode?: 'online' | 'offline';
    fee_type?: 'paid' | 'exempt';
    monthly_fee?: number;
    age?: number | null;
    education_stage?: string | null;
    education_type?: 'azhar' | 'general' | null;
    country?: string | null;
    governorate?: string | null;
    village?: string | null;
  }
) {
  const row = await db
    .prepare('SELECT id, user_id FROM students WHERE id = ?')
    .bind(studentId)
    .first<{ id: number; user_id: number }>();
  if (!row) {
    throw new AppError('الطالب غير موجود', 404, 'STUDENT_NOT_FOUND');
  }

  if (input.name !== undefined) {
    await db.prepare('UPDATE users SET name = ? WHERE id = ?').bind(input.name, row.user_id).run();
  }
  if (input.phone !== undefined) {
    await db.prepare('UPDATE users SET phone = ? WHERE id = ?').bind(input.phone || null, row.user_id).run();
    await db.prepare('UPDATE students SET phone = ? WHERE id = ?').bind(input.phone, studentId).run();
  }

  const studentUpdates: Array<[string, string | number | null]> = [];
  if (input.parent_phone !== undefined) studentUpdates.push(['parent_phone', input.parent_phone]);
  if (input.family_code !== undefined) studentUpdates.push(['family_code', input.family_code || null]);
  if (input.branch !== undefined) {
    studentUpdates.push(['branch', input.branch]);
    await db.prepare('UPDATE users SET branch = ? WHERE id = ?').bind(input.branch, row.user_id).run();
  }
  if (input.class_id !== undefined) studentUpdates.push(['class_id', input.class_id]);
  if (input.current_surah !== undefined) studentUpdates.push(['current_surah', input.current_surah]);
  if (input.attendance_mode !== undefined) studentUpdates.push(['attendance_mode', input.attendance_mode]);
  if (input.fee_type !== undefined) studentUpdates.push(['fee_type', input.fee_type]);
  if (input.monthly_fee !== undefined) studentUpdates.push(['monthly_fee', input.monthly_fee]);
  if (input.age !== undefined) studentUpdates.push(['age', input.age]);
  if (input.education_stage !== undefined) studentUpdates.push(['education_stage', input.education_stage]);
  if (input.education_type !== undefined) studentUpdates.push(['education_type', input.education_type]);
  if (input.country !== undefined) studentUpdates.push(['country', input.country]);
  if (input.governorate !== undefined) studentUpdates.push(['governorate', input.governorate]);
  if (input.village !== undefined) studentUpdates.push(['village', input.village]);

  if (studentUpdates.length > 0) {
    const sets = studentUpdates.map(([col]) => `${col} = ?`).join(', ');
    const vals = studentUpdates.map(([, v]) => v);
    await db
      .prepare(`UPDATE students SET ${sets} WHERE id = ?`)
      .bind(...vals, studentId)
      .run();
  }

  return { updated: true };
}
