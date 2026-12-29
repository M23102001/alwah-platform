import { hashPassword } from '../utils/crypto';
import { AppError } from '../utils/response';

export async function getAdminKpis(db: D1Database, monthPrefix: string) {
  const [studentsCount, classesCount, staffCount, incomeRow, expenseRow, tuitionRow] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS cnt FROM students WHERE status = 'active'").first<{ cnt: number }>(),
    db.prepare('SELECT COUNT(*) AS cnt FROM classes').first<{ cnt: number }>(),
    db.prepare("SELECT COUNT(*) AS cnt FROM users WHERE role IN ('admin', 'teacher') AND is_active = 1").first<{ cnt: number }>(),
    db
      .prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM finances WHERE type = 'income' AND date LIKE ?")
      .bind(`${monthPrefix}%`)
      .first<{ total: number }>(),
    db
      .prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM finances WHERE type = 'expense' AND date LIKE ?")
      .bind(`${monthPrefix}%`)
      .first<{ total: number }>(),
    db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN s.fee_type = 'paid' THEN s.monthly_fee ELSE 0 END), 0) AS expected_tuition,
           SUM(CASE WHEN s.fee_type = 'paid' THEN 1 ELSE 0 END) AS paid_students_count,
           SUM(CASE WHEN s.fee_type = 'exempt' THEN 1 ELSE 0 END) AS exempt_students_count
         FROM students s
         JOIN users u ON u.id = s.user_id
         WHERE s.status = 'active' AND u.is_active = 1`
      )
      .first<{ expected_tuition: number; paid_students_count: number; exempt_students_count: number }>(),
  ]);

  const monthlyIncome = incomeRow?.total ?? 0;
  const monthlyExpenses = expenseRow?.total ?? 0;
  const expectedTuition = tuitionRow?.expected_tuition ?? 0;

  return {
    total_students: studentsCount?.cnt ?? 0,
    total_classes: classesCount?.cnt ?? 0,
    total_staff: staffCount?.cnt ?? 0,
    monthly_income: monthlyIncome,
    monthly_expenses: monthlyExpenses,
    net_balance: monthlyIncome - monthlyExpenses,
    expected_tuition: expectedTuition,
    remaining_tuition: Math.max(0, expectedTuition - monthlyIncome),
    paid_students_count: tuitionRow?.paid_students_count ?? 0,
    exempt_students_count: tuitionRow?.exempt_students_count ?? 0,
  };
}

export async function listUsersAdmin(db: D1Database, role?: string) {
  if (role && ['admin', 'teacher', 'student'].includes(role)) {
    const res = await db
      .prepare(
        `SELECT u.id, u.name, u.phone, u.email, u.role, u.branch, u.is_active, u.can_collect_fees, u.created_at,
                s.id AS student_id, s.student_code, s.family_code, s.class_id, s.parent_phone, s.current_surah, s.status AS student_status,
                s.attendance_mode, s.fee_type, s.monthly_fee,
                s.age, s.education_stage, s.education_type, s.country, s.governorate, s.village,
                c.name AS class_name
         FROM users u
         LEFT JOIN students s ON s.user_id = u.id
         LEFT JOIN classes c ON c.id = s.class_id
         WHERE u.role = ?
         ORDER BY u.id DESC`
      )
      .bind(role)
      .all();
    return res.results;
  }

  const res = await db
    .prepare(
      `SELECT u.id, u.name, u.phone, u.email, u.role, u.branch, u.is_active, u.can_collect_fees, u.created_at,
              s.id AS student_id, s.student_code, s.family_code, s.class_id, s.parent_phone, s.current_surah, s.status AS student_status,
              s.attendance_mode, s.fee_type, s.monthly_fee,
              s.age, s.education_stage, s.education_type, s.country, s.governorate, s.village,
              c.name AS class_name
       FROM users u
       LEFT JOIN students s ON s.user_id = u.id
       LEFT JOIN classes c ON c.id = s.class_id
       ORDER BY u.id DESC`
    )
    .all();
  return res.results;
}

export async function createUserAdmin(
  db: D1Database,
  input: {
    name: string;
    phone?: string;
    password?: string;
    role: 'admin' | 'teacher' | 'student';
    branch?: 'المنشأة الجديدة' | 'تاج العجم';
    class_id?: number | null;
    family_code?: string | null;
    student_code?: string;
    parent_phone?: string;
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
  const cleanPhone = input.phone?.trim() || null;
  if (input.role !== 'student' && !cleanPhone) {
    throw new AppError('رقم الهاتف مطلوب للمعلم والمدير', 400, 'PHONE_REQUIRED');
  }
  if (input.role !== 'student' && (!input.password || input.password.length < 6)) {
    throw new AppError('كلمة المرور مطلوبة (6 أحرف على الأقل)', 400, 'PASSWORD_REQUIRED');
  }

  if (cleanPhone && input.role !== 'student') {
    const existing = await db
      .prepare('SELECT id FROM users WHERE phone = ?')
      .bind(cleanPhone)
      .first<{ id: number }>();
    if (existing) {
      throw new AppError('رقم الهاتف مسجل بالفعل', 409, 'PHONE_EXISTS');
    }
  }

  const branch = input.branch ?? 'المنشأة الجديدة';
  const rawPassword = input.password?.trim() || '123456';
  const passwordHash = await hashPassword(rawPassword);
  const userInsert = await db
    .prepare('INSERT INTO users (name, phone, password_hash, role, branch, is_active) VALUES (?, ?, ?, ?, ?, 1)')
    .bind(input.name, cleanPhone, passwordHash, input.role, branch)
    .run();

  const userId = userInsert.meta.last_row_id;

  if (input.role === 'student') {
    const code = input.student_code || `ALW-${1000 + Number(userId)}`;
    const mode = input.attendance_mode ?? 'offline';
    const feeType = input.fee_type ?? 'paid';
    const feeAmount =
      feeType === 'exempt' ? 0 : (input.monthly_fee ?? (mode === 'online' ? 200 : 50));

    await db
      .prepare(
        `INSERT INTO students (user_id, class_id, student_code, phone, parent_phone, current_surah, status, attendance_mode, branch, fee_type, monthly_fee, education_stage)
         VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`
      )
      .bind(
        userId,
        input.class_id ?? null,
        code,
        cleanPhone ?? '',
        input.parent_phone?.trim() || cleanPhone || '',
        input.current_surah ?? 114,
        mode,
        branch,
        feeType,
        feeAmount,
        input.education_stage?.trim() || null
      )
      .run();

    return { id: userId, student_code: code };
  }

  return { id: userId };
}

export async function bulkCreateStudentsAdmin(
  db: D1Database,
  input: {
    names: string[];
    class_id?: number | null;
    family_code?: string | null;
    attendance_mode: 'online' | 'offline';
    branch?: 'المنشأة الجديدة' | 'تاج العجم';
    fee_type: 'paid' | 'exempt';
    monthly_fee?: number;
  }
) {
  const branch = input.branch ?? 'المنشأة الجديدة';
  const defaultPasswordHash = await hashPassword('123456');
    const feeAmount =
    input.fee_type === 'exempt'
      ? 0
      : (input.monthly_fee ?? (input.attendance_mode === 'online' ? 200 : 50));

  const created: Array<{ id: number; name: string; student_code: string }> = [];

  for (const name of input.names) {
    const userInsert = await db
      .prepare('INSERT INTO users (name, phone, password_hash, role, branch, is_active) VALUES (?, NULL, ?, ?, ?, 1)')
      .bind(name, defaultPasswordHash, 'student', branch)
      .run();
    const userId = Number(userInsert.meta.last_row_id);
    const code = `ALW-${1000 + userId}`;

    await db
      .prepare(
        `INSERT INTO students (user_id, class_id, student_code, phone, parent_phone, current_surah, status, attendance_mode, branch, fee_type, monthly_fee)
         VALUES (?, ?, ?, '', '', 114, 'active', ?, ?, ?, ?)`
      )
      .bind(userId, input.class_id ?? null, code, input.attendance_mode, branch, input.fee_type, feeAmount)
      .run();

    created.push({ id: userId, name, student_code: code });
  }

  return created;
}

export async function updateUserAdmin(
  db: D1Database,
  userId: number,
  input: {
    name?: string;
    phone?: string;
    password?: string;
    is_active?: boolean;
    can_collect_fees?: boolean;
    branch?: 'المنشأة الجديدة' | 'تاج العجم';
    class_id?: number | null;
    family_code?: string | null;
    parent_phone?: string;
    current_surah?: number;
    status?: 'active' | 'inactive' | 'graduated';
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
  const user = await db
    .prepare('SELECT id, role FROM users WHERE id = ?')
    .bind(userId)
    .first<{ id: number; role: string }>();
  if (!user) {
    throw new AppError('المستخدم غير موجود', 404, 'USER_NOT_FOUND');
  }

  if (input.name !== undefined) {
    await db.prepare('UPDATE users SET name = ? WHERE id = ?').bind(input.name, userId).run();
  }
  if (input.phone !== undefined) {
    await db.prepare('UPDATE users SET phone = ? WHERE id = ?').bind(input.phone || null, userId).run();
    if (user.role === 'student') {
      await db.prepare('UPDATE students SET phone = ? WHERE user_id = ?').bind(input.phone, userId).run();
    }
  }
  if (input.password !== undefined) {
    const hash = await hashPassword(input.password);
    await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(hash, userId).run();
  }
  if (input.is_active !== undefined) {
    await db
      .prepare('UPDATE users SET is_active = ? WHERE id = ?')
      .bind(input.is_active ? 1 : 0, userId)
      .run();
  }
  if (input.can_collect_fees !== undefined) {
    await db
      .prepare('UPDATE users SET can_collect_fees = ? WHERE id = ?')
      .bind(input.can_collect_fees ? 1 : 0, userId)
      .run();
  }
  if (input.branch !== undefined) {
    await db.prepare('UPDATE users SET branch = ? WHERE id = ?').bind(input.branch, userId).run();
    if (user.role === 'student') {
      await db.prepare('UPDATE students SET branch = ? WHERE user_id = ?').bind(input.branch, userId).run();
    }
  }

  if (user.role === 'student') {
    if (input.family_code !== undefined) {
      await db.prepare('UPDATE students SET family_code = ? WHERE user_id = ?').bind(input.family_code || null, userId).run();
    }
    if (input.class_id !== undefined) {
      await db.prepare('UPDATE students SET class_id = ? WHERE user_id = ?').bind(input.class_id, userId).run();
    }
    if (input.parent_phone !== undefined) {
      await db.prepare('UPDATE students SET parent_phone = ? WHERE user_id = ?').bind(input.parent_phone, userId).run();
    }
    if (input.current_surah !== undefined) {
      await db.prepare('UPDATE students SET current_surah = ? WHERE user_id = ?').bind(input.current_surah, userId).run();
    }
    if (input.status !== undefined) {
      await db.prepare('UPDATE students SET status = ? WHERE user_id = ?').bind(input.status, userId).run();
    }
    if (input.attendance_mode !== undefined) {
      await db.prepare('UPDATE students SET attendance_mode = ? WHERE user_id = ?').bind(input.attendance_mode, userId).run();
    }
    if (input.fee_type !== undefined) {
      await db.prepare('UPDATE students SET fee_type = ? WHERE user_id = ?').bind(input.fee_type, userId).run();
      if (input.fee_type === 'exempt') {
        await db.prepare('UPDATE students SET monthly_fee = 0 WHERE user_id = ?').bind(userId).run();
      }
    }
    if (input.monthly_fee !== undefined && input.fee_type !== 'exempt') {
      await db.prepare('UPDATE students SET monthly_fee = ? WHERE user_id = ?').bind(input.monthly_fee, userId).run();
    }
    if (input.age !== undefined) {
      await db.prepare('UPDATE students SET age = ? WHERE user_id = ?').bind(input.age, userId).run();
    }
    if (input.education_stage !== undefined) {
      await db.prepare('UPDATE students SET education_stage = ? WHERE user_id = ?').bind(input.education_stage, userId).run();
    }
    if (input.education_type !== undefined) {
      await db.prepare('UPDATE students SET education_type = ? WHERE user_id = ?').bind(input.education_type, userId).run();
    }
    if (input.country !== undefined) {
      await db.prepare('UPDATE students SET country = ? WHERE user_id = ?').bind(input.country, userId).run();
    }
    if (input.governorate !== undefined) {
      await db.prepare('UPDATE students SET governorate = ? WHERE user_id = ?').bind(input.governorate, userId).run();
    }
    if (input.village !== undefined) {
      await db.prepare('UPDATE students SET village = ? WHERE user_id = ?').bind(input.village, userId).run();
    }
  }
}

export async function deleteUserAdmin(db: D1Database, userId: number, actorId: number) {
  if (userId === actorId) {
    throw new AppError('لا يمكنك حذف حسابك الشخصي أثناء تسجيل الدخول', 400, 'CANNOT_DELETE_SELF');
  }
  const res = await db.prepare('DELETE FROM users WHERE id = ?').bind(userId).run();
  if (res.meta.changes === 0) {
    throw new AppError('المستخدم غير موجود', 404, 'USER_NOT_FOUND');
  }
}

// Classes CRUD
export async function listClassesAdmin(db: D1Database) {
  const res = await db
    .prepare(
      `SELECT c.id, c.name, c.teacher_id, u.name AS teacher_name, c.schedule, c.created_at,
              (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) AS students_count
       FROM classes c
       LEFT JOIN users u ON u.id = c.teacher_id
       ORDER BY c.id DESC`
    )
    .all();
  return res.results;
}

export async function createClassAdmin(
  db: D1Database,
  input: { name: string; teacher_id?: number | null; schedule: string }
) {
  const res = await db
    .prepare('INSERT INTO classes (name, teacher_id, schedule) VALUES (?, ?, ?)')
    .bind(input.name, input.teacher_id ?? null, input.schedule)
    .run();
  return { id: res.meta.last_row_id };
}

export async function updateClassAdmin(
  db: D1Database,
  classId: number,
  input: { name?: string; teacher_id?: number | null; schedule?: string }
) {
  if (input.name !== undefined) {
    await db.prepare('UPDATE classes SET name = ? WHERE id = ?').bind(input.name, classId).run();
  }
  if (input.teacher_id !== undefined) {
    await db.prepare('UPDATE classes SET teacher_id = ? WHERE id = ?').bind(input.teacher_id, classId).run();
  }
  if (input.schedule !== undefined) {
    await db.prepare('UPDATE classes SET schedule = ? WHERE id = ?').bind(input.schedule, classId).run();
  }
}

export async function deleteClassAdmin(db: D1Database, classId: number) {
  const res = await db.prepare('DELETE FROM classes WHERE id = ?').bind(classId).run();
  if (res.meta.changes === 0) throw new AppError('الحلقة غير موجودة', 404, 'NOT_FOUND');
}

// Finances CRUD
export async function listFinancesAdmin(db: D1Database, month?: string, type?: string) {
  const conditions: string[] = [];
  const binds: string[] = [];
  if (month) {
    conditions.push('f.date LIKE ?');
    binds.push(`${month}%`);
  }
  if (type && (type === 'income' || type === 'expense')) {
    conditions.push('f.type = ?');
    binds.push(type);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const stmt = db.prepare(
    `SELECT f.*, u.name AS created_by_name
     FROM finances f
     LEFT JOIN users u ON u.id = f.created_by
     ${where}
     ORDER BY f.date DESC, f.id DESC
     LIMIT 200`
  );
  const res = binds.length > 0 ? await stmt.bind(...binds).all() : await stmt.all();
  return res.results;
}

export async function createFinanceAdmin(
  db: D1Database,
  createdBy: number,
  input: { type: 'income' | 'expense'; category: string; amount: number; description?: string; date: string; branch?: 'المنشأة الجديدة' | 'تاج العجم' }
) {
  const branch = input.branch ?? 'المنشأة الجديدة';
  const res = await db
    .prepare(
      'INSERT INTO finances (type, category, amount, description, date, branch, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(input.type, input.category, input.amount, input.description ?? null, input.date, branch, createdBy)
    .run();
  return { id: res.meta.last_row_id };
}

export async function deleteFinanceAdmin(db: D1Database, id: number) {
  const res = await db.prepare('DELETE FROM finances WHERE id = ?').bind(id).run();
  if (res.meta.changes === 0) throw new AppError('السجل المالي غير موجود', 404, 'NOT_FOUND');
}

// Staff Salaries
export async function listSalariesAdmin(db: D1Database, month?: string) {
  const query = month
    ? `SELECT ss.*, u.name AS staff_name, u.role AS staff_role
       FROM staff_salaries ss
       JOIN users u ON u.id = ss.user_id
       WHERE ss.month = ?
       ORDER BY ss.id DESC`
    : `SELECT ss.*, u.name AS staff_name, u.role AS staff_role
       FROM staff_salaries ss
       JOIN users u ON u.id = ss.user_id
       ORDER BY ss.month DESC, ss.id DESC`;
  const res = month
    ? await db.prepare(query).bind(month).all()
    : await db.prepare(query).all();
  return res.results;
}

export async function createSalaryAdmin(
  db: D1Database,
  input: {
    user_id: number;
    base_salary: number;
    bonuses: number;
    deductions: number;
    month: string;
    paid_status: 'pending' | 'paid';
  }
) {
  const paidAt = input.paid_status === 'paid' ? new Date().toISOString() : null;
  const res = await db
    .prepare(
      `INSERT INTO staff_salaries (user_id, base_salary, bonuses, deductions, month, paid_status, paid_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      input.user_id,
      input.base_salary,
      input.bonuses,
      input.deductions,
      input.month,
      input.paid_status,
      paidAt
    )
    .run();
  return { id: res.meta.last_row_id };
}

export async function updateSalaryAdmin(
  db: D1Database,
  id: number,
  input: { paid_status: 'pending' | 'paid'; bonuses?: number; deductions?: number }
) {
  const paidAt = input.paid_status === 'paid' ? new Date().toISOString() : null;
  await db
    .prepare('UPDATE staff_salaries SET paid_status = ?, paid_at = ? WHERE id = ?')
    .bind(input.paid_status, paidAt, id)
    .run();
  if (input.bonuses !== undefined) {
    await db.prepare('UPDATE staff_salaries SET bonuses = ? WHERE id = ?').bind(input.bonuses, id).run();
  }
  if (input.deductions !== undefined) {
    await db.prepare('UPDATE staff_salaries SET deductions = ? WHERE id = ?').bind(input.deductions, id).run();
  }
}

const RANK_GRADE_SCORE: Record<string, number> = {
  'امتياز': 100,
  'جيد جداً': 88,
  'جيد': 75,
  'مقبول': 62,
  'ضعيف (إعادة)': 40,
};

function resolveDateRange(monthPrefix: string, opts?: { fromDate?: string; toDate?: string }) {
  const from = opts?.fromDate?.trim() || `${monthPrefix}-01`;
  const to = opts?.toDate?.trim() || `${monthPrefix}-31`;
  const d1 = new Date(`${from}T00:00:00Z`);
  const d2 = new Date(`${to}T00:00:00Z`);
  let workingDays = 22;
  if (!Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime()) && d2 >= d1) {
    let count = 0;
    const cur = new Date(d1);
    while (cur <= d2 && count < 366) {
      const day = cur.getUTCDay();
      if (day !== 4 && day !== 5) count++; // Exclude Thu & Fri
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    workingDays = Math.max(1, count);
  }
  return { from, to, workingDays };
}

export async function getMonthlyStudentRankingsAdmin(
  db: D1Database,
  monthPrefix: string,
  opts?: { fromDate?: string; toDate?: string; mode?: 'all' | 'online' | 'offline'; studentId?: number }
) {
  const { from, to, workingDays } = resolveDateRange(monthPrefix, opts);
  const conditions = ['u.is_active = 1'];
  const binds: Array<string | number> = [];

  if (opts?.mode === 'online' || opts?.mode === 'offline') {
    conditions.push('s.attendance_mode = ?');
    binds.push(opts.mode);
  }
  if (opts?.studentId && Number.isInteger(opts.studentId) && opts.studentId > 0) {
    conditions.push('s.id = ?');
    binds.push(opts.studentId);
  }

  const studentsStmt = db.prepare(
    `SELECT s.id AS student_id, u.name, s.student_code, s.attendance_mode, s.fee_type, s.monthly_fee,
            s.country, s.governorate, s.village,
            c.name AS class_name, qs.name_ar AS current_surah_name
     FROM students s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN classes c ON c.id = s.class_id
     LEFT JOIN quran_surahs qs ON qs.number = s.current_surah
     WHERE ${conditions.join(' AND ')}`
  );
  const studentsRes = (
    binds.length > 0 ? await studentsStmt.bind(...binds).all() : await studentsStmt.all()
  ) as {
    results: Array<{
      student_id: number;
      name: string;
      student_code: string;
      attendance_mode: 'online' | 'offline';
      fee_type: 'paid' | 'exempt';
      monthly_fee: number;
      country: string | null;
      governorate: string | null;
      village: string | null;
      class_name: string | null;
      current_surah_name: string | null;
    }>;
  };

  const recitationsRes = await db
    .prepare(
      `SELECT student_id, lawh_grade, date
       FROM daily_recitations
       WHERE date >= ? AND date <= ?`
    )
    .bind(from, to)
    .all<{ student_id: number; lawh_grade: string; date: string }>();

  const examsRes = await db
    .prepare(
      `SELECT student_id, COUNT(*) AS passed_count
       FROM surah_exams
       WHERE passed = 1 AND substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ?
       GROUP BY student_id`
    )
    .bind(from, to)
    .all<{ student_id: number; passed_count: number }>();

  const recMap = new Map<number, { grades: string[]; dates: Set<string>; lastDate: string | null }>();
  for (const r of recitationsRes.results) {
    const entry = recMap.get(r.student_id) ?? { grades: [], dates: new Set<string>(), lastDate: null };
    entry.grades.push(r.lawh_grade);
    entry.dates.add(r.date);
    if (!entry.lastDate || r.date > entry.lastDate) entry.lastDate = r.date;
    recMap.set(r.student_id, entry);
  }

  const examMap = new Map<number, number>();
  for (const e of examsRes.results) {
    examMap.set(e.student_id, e.passed_count);
  }

  const ranked = studentsRes.results.map((st) => {
    const rec = recMap.get(st.student_id);
    const grades = rec?.grades ?? [];
    const presentDays = rec?.dates.size ?? 0;
    const absentDays = Math.max(0, workingDays - presentDays);
    const attendanceRate = Math.min(100, Math.round((presentDays / workingDays) * 100));
    const examsPassed = examMap.get(st.student_id) ?? 0;
    const avgScore =
      grades.length > 0
        ? Math.round(
            grades.reduce((acc, g) => acc + (RANK_GRADE_SCORE[g] ?? 62), 0) / grades.length
          )
        : 0;
    const totalPoints = avgScore + grades.length * 3 + examsPassed * 15;
    return {
      ...st,
      recitations_count: grades.length,
      present_days: presentDays,
      absent_days: absentDays,
      attendance_rate: attendanceRate,
      last_recitation_date: rec?.lastDate ?? null,
      average_score: avgScore,
      exams_passed: examsPassed,
      total_points: totalPoints,
    };
  });

  ranked.sort(
    (a, b) =>
      b.total_points - a.total_points ||
      b.average_score - a.average_score ||
      b.recitations_count - a.recitations_count
  );

  return ranked.map((item, idx) => ({
    rank: idx + 1,
    ...item,
  }));
}

export async function getTeacherAttendanceReportAdmin(
  db: D1Database,
  monthPrefix: string,
  opts?: { fromDate?: string; toDate?: string; teacherId?: number }
) {
  const { from, to, workingDays } = resolveDateRange(monthPrefix, opts);
  const conditions = ["role IN ('teacher', 'admin')", 'is_active = 1'];
  const binds: Array<string | number> = [];
  if (opts?.teacherId && Number.isInteger(opts.teacherId) && opts.teacherId > 0) {
    conditions.push('id = ?');
    binds.push(opts.teacherId);
  }

  const teachersStmt = db.prepare(
    `SELECT id AS teacher_id, name, phone, role
     FROM users
     WHERE ${conditions.join(' AND ')}
     ORDER BY name ASC`
  );
  const teachersRes = (
    binds.length > 0 ? await teachersStmt.bind(...binds).all() : await teachersStmt.all()
  ) as { results: Array<{ teacher_id: number; name: string; phone: string | null; role: string }> };

  const recsRes = await db
    .prepare(
      `SELECT teacher_id, date, student_id
       FROM daily_recitations
       WHERE teacher_id IS NOT NULL AND date >= ? AND date <= ?`
    )
    .bind(from, to)
    .all<{ teacher_id: number; date: string; student_id: number }>();

  const statsMap = new Map<
    number,
    { dates: Set<string>; students: Set<number>; recitationsCount: number; lastDate: string | null }
  >();
  for (const r of recsRes.results) {
    const entry = statsMap.get(r.teacher_id) ?? {
      dates: new Set<string>(),
      students: new Set<number>(),
      recitationsCount: 0,
      lastDate: null,
    };
    entry.dates.add(r.date);
    entry.students.add(r.student_id);
    entry.recitationsCount++;
    if (!entry.lastDate || r.date > entry.lastDate) entry.lastDate = r.date;
    statsMap.set(r.teacher_id, entry);
  }

  return teachersRes.results.map((t) => {
    const st = statsMap.get(t.teacher_id);
    const presentDays = st?.dates.size ?? 0;
    const absentDays = Math.max(0, workingDays - presentDays);
    const attendanceRate = Math.min(100, Math.round((presentDays / workingDays) * 100));
    return {
      ...t,
      present_days: presentDays,
      absent_days: absentDays,
      working_days: workingDays,
      attendance_rate: attendanceRate,
      recitations_logged: st?.recitationsCount ?? 0,
      students_taught: st?.students.size ?? 0,
      last_active_date: st?.lastDate ?? null,
    };
  });
}

export async function getFinancialReportAdmin(
  db: D1Database,
  monthPrefix: string,
  opts?: { fromDate?: string; toDate?: string }
) {
  const { from, to } = resolveDateRange(monthPrefix, opts);
  const rowsRes = await db
    .prepare(
      `SELECT id, type, category, amount, description, date, created_at
       FROM finances
       WHERE date >= ? AND date <= ?
       ORDER BY date DESC, id DESC`
    )
    .bind(from, to)
    .all<{
      id: number;
      type: 'income' | 'expense';
      category: string;
      amount: number;
      description: string | null;
      date: string;
      created_at: string;
    }>();

  const incomeRows = rowsRes.results.filter((r) => r.type === 'income');
  const expenseRows = rowsRes.results.filter((r) => r.type === 'expense');
  const totalIncome = incomeRows.reduce((s, r) => s + Number(r.amount || 0), 0);
  const totalExpenses = expenseRows.reduce((s, r) => s + Number(r.amount || 0), 0);

  const dailyMap = new Map<string, { date: string; income: number; expense: number; net: number }>();
  for (const r of rowsRes.results) {
    const cur = dailyMap.get(r.date) ?? { date: r.date, income: 0, expense: 0, net: 0 };
    if (r.type === 'income') cur.income += Number(r.amount || 0);
    else cur.expense += Number(r.amount || 0);
    cur.net = cur.income - cur.expense;
    dailyMap.set(r.date, cur);
  }

  return {
    from,
    to,
    total_income: totalIncome,
    total_expenses: totalExpenses,
    net_balance: totalIncome - totalExpenses,
    income_rows: incomeRows,
    expense_rows: expenseRows,
    daily_summary: Array.from(dailyMap.values()).sort((a, b) => (a.date < b.date ? 1 : -1)),
  };
}

export interface GradingRules {
  hifz_weight: number;
  tajweed_weight: number;
  tashkeel_weight: number;
  min_excellent: number;
  min_very_good: number;
  min_good: number;
  min_acceptable: number;
}

const DEFAULT_GRADING_RULES: GradingRules = {
  hifz_weight: 1,
  tajweed_weight: 0.5,
  tashkeel_weight: 0.25,
  min_excellent: 90,
  min_very_good: 80,
  min_good: 70,
  min_acceptable: 55,
};

export async function getGradingRules(db: D1Database): Promise<GradingRules> {
  try {
    const row = await db
      .prepare("SELECT value_json FROM academy_settings WHERE key = 'grading_rules'")
      .first<{ value_json: string }>();
    if (!row) return DEFAULT_GRADING_RULES;
    return { ...DEFAULT_GRADING_RULES, ...(JSON.parse(row.value_json) as Partial<GradingRules>) };
  } catch {
    return DEFAULT_GRADING_RULES;
  }
}

export async function updateGradingRules(db: D1Database, rules: GradingRules): Promise<GradingRules> {
  await db
    .prepare(
      `INSERT OR REPLACE INTO academy_settings (key, value_json, updated_at)
       VALUES ('grading_rules', ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))`
    )
    .bind(JSON.stringify(rules))
    .run();
  return rules;
}

export async function listPasswordResetsAdmin(db: D1Database) {
  const res = await db
    .prepare(
      `SELECT pr.*, u.name AS user_name, u.phone AS user_phone, u.email AS user_email
       FROM password_reset_requests pr
       JOIN users u ON u.id = pr.user_id
       ORDER BY pr.id DESC
       LIMIT 30`
    )
    .all();
  return res.results;
}

export async function listTeacherAttendanceAdmin(db: D1Database, date: string) {
  const [teachersRes, recordsRes] = await Promise.all([
    db
      .prepare("SELECT id AS teacher_id, name, phone, role FROM users WHERE role IN ('teacher', 'admin') AND is_active = 1 ORDER BY name ASC")
      .all<{ teacher_id: number; name: string; phone: string | null; role: string }>(),
    db
      .prepare('SELECT * FROM teacher_attendance WHERE date = ?')
      .bind(date)
      .all<{
        id: number;
        teacher_id: number;
        date: string;
        check_in_time: string | null;
        check_out_time: string | null;
        status: 'present' | 'absent' | 'excused';
        notes: string;
      }>(),
  ]);

  const map = new Map(recordsRes.results.map((r) => [r.teacher_id, r]));
  return teachersRes.results.map((t) => {
    const rec = map.get(t.teacher_id);
    return {
      ...t,
      date,
      check_in_time: rec?.check_in_time ?? null,
      check_out_time: rec?.check_out_time ?? null,
      status: rec?.status ?? null,
      notes: rec?.notes ?? '',
    };
  });
}

export async function upsertTeacherAttendanceAdmin(
  db: D1Database,
  input: {
    teacher_id: number;
    date: string;
    check_in_time?: string | null;
    check_out_time?: string | null;
    status: 'present' | 'absent' | 'excused';
    notes?: string;
  }
) {
  await db
    .prepare(
      `INSERT INTO teacher_attendance (teacher_id, date, check_in_time, check_out_time, status, notes)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(teacher_id, date) DO UPDATE SET
         check_in_time = COALESCE(excluded.check_in_time, teacher_attendance.check_in_time),
         check_out_time = COALESCE(excluded.check_out_time, teacher_attendance.check_out_time),
         status = excluded.status,
         notes = excluded.notes`
    )
    .bind(
      input.teacher_id,
      input.date,
      input.check_in_time ?? null,
      input.check_out_time ?? null,
      input.status,
      input.notes ?? ''
    )
    .run();
  return db
    .prepare('SELECT * FROM teacher_attendance WHERE teacher_id = ? AND date = ?')
    .bind(input.teacher_id, input.date)
    .first();
}

export async function listAdminNotifications(db: D1Database) {
  const [rows, unreadRow] = await Promise.all([
    db
      .prepare('SELECT * FROM admin_notifications ORDER BY id DESC LIMIT 40')
      .all<{ id: number; type: string; title: string; message: string; is_read: number; created_at: string }>(),
    db
      .prepare('SELECT COUNT(*) AS cnt FROM admin_notifications WHERE is_read = 0')
      .first<{ cnt: number }>(),
  ]);
  return {
    notifications: rows.results,
    unread_count: unreadRow?.cnt ?? 0,
  };
}

export async function markAdminNotificationsRead(db: D1Database, id?: number) {
  if (id && Number.isInteger(id) && id > 0) {
    await db.prepare('UPDATE admin_notifications SET is_read = 1 WHERE id = ?').bind(id).run();
  } else {
    await db.prepare('UPDATE admin_notifications SET is_read = 1 WHERE is_read = 0').run();
  }
  return { updated: true };
}
