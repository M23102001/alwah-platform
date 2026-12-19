import type { AuthUser, UserRole } from '../types/env';
import { hashPassword, signJwt, verifyPassword } from '../utils/crypto';
import { AppError } from '../utils/response';

interface UserAuthRow {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  password_hash: string | null;
  role: UserRole;
  is_active: number;
}

async function issueAuthSession(
  db: D1Database,
  jwtSecret: string,
  row: { id: number; name: string; phone: string | null; email: string | null; role: UserRole }
): Promise<{ token: string; user: AuthUser }> {
  let studentId: number | undefined;
  let currentSurah: number | undefined;
  let placementCompleted: boolean | undefined;
  if (row.role === 'student') {
    const student = await db
      .prepare('SELECT id, current_surah, placement_completed FROM students WHERE user_id = ?')
      .bind(row.id)
      .first<{ id: number; current_surah: number; placement_completed: number }>();
    studentId = student?.id;
    currentSurah = student?.current_surah;
    placementCompleted = student ? student.placement_completed === 1 : undefined;
  }

  const token = await signJwt(
    {
      sub: row.id,
      role: row.role,
      name: row.name,
    },
    jwtSecret
  );

  return {
    token,
    user: {
      id: row.id,
      name: row.name,
      phone: row.phone,
      email: row.email,
      role: row.role,
      studentId,
      currentSurah,
      placementCompleted,
    },
  };
}

export async function authenticateUser(
  db: D1Database,
  jwtSecret: string,
  phoneOrCode: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  const row = await db
    .prepare(
      `SELECT u.id, u.name, u.phone, u.email, u.password_hash, u.role, u.is_active
       FROM users u
       LEFT JOIN students s ON s.user_id = u.id
       WHERE u.phone = ? OR UPPER(s.student_code) = UPPER(?)`
    )
    .bind(phoneOrCode, phoneOrCode)
    .first<UserAuthRow>();

  if (!row || !row.password_hash) {
    throw new AppError('بيانات الدخول غير صحيحة', 401, 'INVALID_CREDENTIALS');
  }

  if (row.is_active !== 1) {
    throw new AppError('تم إيقاف هذا الحساب، يرجى مراجعة الإدارة', 403, 'ACCOUNT_DISABLED');
  }

  const isPasswordValid = await verifyPassword(password, row.password_hash);
  if (!isPasswordValid) {
    throw new AppError('بيانات الدخول غير صحيحة', 401, 'INVALID_CREDENTIALS');
  }

  return issueAuthSession(db, jwtSecret, row);
}

export async function registerStudentAccount(
  db: D1Database,
  jwtSecret: string,
  input: {
    name: string;
    phone: string;
    parent_phone?: string;
    attendance_mode: 'online' | 'offline';
    age?: number;
    education_stage?: string;
    education_type?: 'azhar' | 'general';
    country?: string;
    governorate?: string;
    village?: string;
    current_surah?: number;
    password: string;
  }
): Promise<{ token: string; user: AuthUser; studentCode: string }> {
  const existing = await db
    .prepare('SELECT id FROM users WHERE phone = ?')
    .bind(input.phone)
    .first<{ id: number }>();
  if (existing) {
    throw new AppError('رقم الهاتف مسجل بالفعل، يمكنك تسجيل الدخول', 409, 'PHONE_EXISTS');
  }

  const passwordHash = await hashPassword(input.password);
  const insertUser = await db
    .prepare('INSERT INTO users (name, phone, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)')
    .bind(input.name, input.phone, passwordHash, 'student')
    .run();

  const userId = Number(insertUser.meta.last_row_id);
  const studentCode = `ALW-${1000 + userId}`;
  const defaultFee = input.attendance_mode === 'online' ? 200 : 50;
  const currentSurah = input.current_surah ?? 114;
  const placementCompleted = currentSurah >= 114 ? 1 : 0;

  await db
    .prepare(
      `INSERT INTO students (
        user_id, class_id, student_code, phone, parent_phone, current_surah, status,
        attendance_mode, fee_type, monthly_fee,
        age, education_stage, education_type, country, governorate, village,
        placement_surah, placement_completed
      ) VALUES (?, NULL, ?, ?, ?, ?, 'active', ?, 'paid', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      userId,
      studentCode,
      input.phone,
      input.parent_phone ?? input.phone,
      currentSurah,
      input.attendance_mode,
      defaultFee,
      input.age ?? null,
      input.education_stage ?? null,
      input.education_type ?? null,
      input.country ?? 'مصر',
      input.governorate ?? null,
      input.village ?? null,
      currentSurah,
      placementCompleted
    )
    .run();

  const session = await issueAuthSession(db, jwtSecret, {
    id: userId,
    name: input.name,
    phone: input.phone,
    email: null,
    role: 'student',
  });

  return { ...session, studentCode };
}

interface GoogleTokenInfo {
  aud: string;
  sub: string;
  email: string;
  email_verified: string;
  name?: string;
}

export async function authenticateWithGoogle(
  db: D1Database,
  jwtSecret: string,
  googleClientId: string,
  credential: string
): Promise<{ token: string; user: AuthUser }> {
  const verifyRes = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
  );
  if (!verifyRes.ok) {
    throw new AppError('فشل التحقق من حساب جوجل', 401, 'INVALID_GOOGLE_TOKEN');
  }

  const info = (await verifyRes.json()) as GoogleTokenInfo;
  if (info.aud !== googleClientId || info.email_verified !== 'true' || !info.email) {
    throw new AppError('حساب جوجل غير مصرح أو البريد غير موثق', 401, 'GOOGLE_AUTH_REJECTED');
  }

  let row = await db
    .prepare(
      'SELECT id, name, phone, email, role, is_active FROM users WHERE google_sub = ? OR email = ?'
    )
    .bind(info.sub, info.email)
    .first<Omit<UserAuthRow, 'password_hash'>>();

  if (!row) {
    const displayName = info.name?.trim() || info.email.split('@')[0] || 'طالب جديد';
    const insertRes = await db
      .prepare(
        'INSERT INTO users (name, email, google_sub, role, is_active) VALUES (?, ?, ?, ?, 1)'
      )
      .bind(displayName, info.email, info.sub, 'student')
      .run();

    const userId = Number(insertRes.meta.last_row_id);
    const studentCode = `ALW-${1000 + userId}`;
    await db
      .prepare(
        `INSERT INTO students (user_id, class_id, student_code, phone, parent_phone, current_surah, status)
         VALUES (?, NULL, ?, '', '', 114, 'active')`
      )
      .bind(userId, studentCode)
      .run();

    row = {
      id: userId,
      name: displayName,
      phone: null,
      email: info.email,
      role: 'student',
      is_active: 1,
    };
  } else {
    if (row.is_active !== 1) {
      throw new AppError('تم إيقاف هذا الحساب، يرجى مراجعة الإدارة', 403, 'ACCOUNT_DISABLED');
    }
    await db
      .prepare('UPDATE users SET google_sub = COALESCE(google_sub, ?), email = COALESCE(email, ?) WHERE id = ?')
      .bind(info.sub, info.email, row.id)
      .run();
  }

  return issueAuthSession(db, jwtSecret, row);
}
