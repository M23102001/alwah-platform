import type { AcademyBranch, AuthUser, Bindings, UserRole } from '../types/env';
import { hashPassword, signJwt, verifyPassword } from '../utils/crypto';
import { logAudit } from '../utils/audit';
import { AppError } from '../utils/response';
import { buildMessageEmailHtml, sendEmailNotification } from './email.service';
import { sendWhatsAppMessage } from './whatsapp.service';

interface UserAuthRow {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  password_hash: string | null;
  role: UserRole;
  branch?: AcademyBranch;
  is_active: number;
}

async function issueAuthSession(
  db: D1Database,
  jwtSecret: string,
  row: { id: number; name: string; phone: string | null; email: string | null; role: UserRole; branch?: AcademyBranch }
): Promise<{ token: string; user: AuthUser }> {
  let canCollectFees = row.role === 'admin';
  let userBranch: AcademyBranch = row.branch ?? 'المنشأة الجديدة';
  if (!row.branch || row.role === 'teacher') {
    const uRow = await db
      .prepare('SELECT can_collect_fees, branch FROM users WHERE id = ?')
      .bind(row.id)
      .first<{ can_collect_fees: number; branch: AcademyBranch }>();
    if (uRow) {
      if (row.role === 'teacher') canCollectFees = uRow.can_collect_fees === 1;
      if (uRow.branch) userBranch = uRow.branch;
    }
  }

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
      branch: userBranch,
      can_collect_fees: canCollectFees,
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
  const res = await db
    .prepare(
      `SELECT u.id, u.name, u.phone, u.email, u.password_hash, u.role, u.is_active, s.student_code, s.family_code
       FROM users u
       LEFT JOIN students s ON s.user_id = u.id
       WHERE u.phone = ? OR LOWER(u.email) = LOWER(?) OR UPPER(s.student_code) = UPPER(?) OR UPPER(s.family_code) = UPPER(?)`
    )
    .bind(phoneOrCode, phoneOrCode, phoneOrCode, phoneOrCode)
    .all<UserAuthRow & { student_code: string | null; family_code: string | null }>();

  const candidates = res.results;
  if (candidates.length === 0) {
    throw new AppError('بيانات الدخول غير صحيحة', 401, 'INVALID_CREDENTIALS');
  }

  const validMatches: Array<UserAuthRow & { student_code: string | null }> = [];
  for (const row of candidates) {
    if (!row.password_hash) continue;
    const isPasswordValid = await verifyPassword(password, row.password_hash);
    if (isPasswordValid) {
      validMatches.push(row);
    }
  }

  if (validMatches.length === 0) {
    throw new AppError('بيانات الدخول غير صحيحة', 401, 'INVALID_CREDENTIALS');
  }

  if (validMatches.length > 1) {
    throw new AppError(
      'يوجد أكثر من طالب مسجل بنفس الرقم وكلمة المرور، اختر كود الطالب للدخول',
      409,
      'MULTIPLE_ACCOUNTS',
      {
        accounts: validMatches.map((m) => ({
          name: m.name,
          student_code: m.student_code,
          role: m.role,
        })),
      }
    );
  }

  const row = validMatches[0]!;
  if (row.is_active !== 1) {
    throw new AppError('تم إيقاف هذا الحساب، يرجى مراجعة الإدارة', 403, 'ACCOUNT_DISABLED');
  }

  return issueAuthSession(db, jwtSecret, row);
}

export async function registerStudentAccount(
  db: D1Database,
  jwtSecret: string,
  input: {
    name: string;
    phone: string;
    email?: string;
    parent_phone?: string;
    attendance_mode: 'online' | 'offline';
    branch?: AcademyBranch;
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
  const cleanEmail = input.email?.trim() || null;
  const passwordHash = await hashPassword(input.password);
  const branch: AcademyBranch = input.branch ?? 'المنشأة الجديدة';
  const insertUser = await db
    .prepare('INSERT INTO users (name, phone, email, password_hash, role, branch, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)')
    .bind(input.name, input.phone, cleanEmail, passwordHash, 'student', branch)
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
        attendance_mode, branch, fee_type, monthly_fee,
        age, education_stage, education_type, country, governorate, village,
        placement_surah, placement_completed
      ) VALUES (?, NULL, ?, ?, ?, ?, 'active', ?, ?, 'paid', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      userId,
      studentCode,
      input.phone,
      input.parent_phone ?? input.phone,
      currentSurah,
      input.attendance_mode,
      branch,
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
    email: cleanEmail,
    role: 'student',
  });

  await db
    .prepare(
      `INSERT INTO admin_notifications (type, title, message)
       VALUES ('new_student', ?, ?)`
    )
    .bind(
      `طالب جديد: ${input.name} (${studentCode})`,
      `الاسم: ${input.name} • الكود: ${studentCode} • الهاتف: ${input.phone} • الدراسة: ${input.attendance_mode === 'online' ? 'أونلاين' : 'أوفلاين'} • البلد: ${input.country ?? 'مصر'}`
    )
    .run();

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

    await db
      .prepare(
        `INSERT INTO admin_notifications (type, title, message)
         VALUES ('new_student', ?, ?)`
      )
      .bind(
        `طالب جديد (جوجل): ${displayName} (${studentCode})`,
        `الاسم: ${displayName} • الكود: ${studentCode} • البريد: ${info.email}`
      )
      .run();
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

export async function requestPasswordReset(
  db: D1Database,
  env: Bindings,
  identifier: string
): Promise<{ message: string; accounts_count: number }> {
  const clean = identifier.trim();
  const res = await db
    .prepare(
      `SELECT u.id, u.name, u.phone, u.email, u.role
       FROM users u
       LEFT JOIN students s ON s.user_id = u.id
       WHERE u.phone = ? OR LOWER(u.email) = LOWER(?) OR UPPER(s.student_code) = UPPER(?)`
    )
    .bind(clean, clean, clean)
    .all<{ id: number; name: string; phone: string | null; email: string | null; role: UserRole }>();

  if (res.results.length === 0) {
    throw new AppError('لم يتم العثور على حساب بهذه البيانات', 404, 'USER_NOT_FOUND');
  }

  const target = res.results[0]!;
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  const otpCode = String(100000 + (arr[0]! % 900000));
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString().slice(0, 19) + 'Z';

  await db
    .prepare("UPDATE password_reset_requests SET status = 'expired' WHERE user_id = ? AND status = 'pending'")
    .bind(target.id)
    .run();

  await db
    .prepare(
      `INSERT INTO password_reset_requests (user_id, identifier, role, otp_code, status, expires_at)
       VALUES (?, ?, ?, ?, 'pending', ?)`
    )
    .bind(target.id, clean, target.role, otpCode, expiresAt)
    .run();

  const msg = `رمز استعادة كلمة المرور لحساب (${target.name}) في أكاديمية ألواح هو: ${otpCode} (صالح لمدة 30 دقيقة).`;
  if (target.phone) {
    await sendWhatsAppMessage(env, db, target.phone, msg, 'password_reset');
  }
  if (target.email) {
    await sendEmailNotification(env, {
      to: target.email,
      subject: 'رمز استعادة كلمة المرور — أكاديمية ألواح',
      html: buildMessageEmailHtml({
        recipientName: target.name,
        senderName: 'إدارة أكاديمية ألواح',
        senderRoleLabel: 'نظام الأمان',
        messageBody: msg,
      }),
    });
  }
  if (env.ADMIN_WHATSAPP_PHONE) {
    await sendWhatsAppMessage(
      env,
      db,
      env.ADMIN_WHATSAPP_PHONE,
      `طلب استعادة كلمة سر (${target.role}) للاسم: ${target.name}`,
      'password_reset_admin'
    );
  }
  await db
    .prepare(
      `INSERT INTO admin_notifications (type, title, message) VALUES ('password_reset', ?, ?)`
    )
    .bind(`طلب استعادة كلمة مرور: ${target.name}`, `الحساب (${target.role}) طلب رمز استعادة جديد`)
    .run()
    .catch(() => {});
  void logAudit(db, { id: target.id, name: target.name, role: target.role }, 'PASSWORD_RESET_REQUEST', 'users', target.id, 'OTP issued');

  return {
    message: 'تم إنشاء رمز الاستعادة. سيصلك عبر البريد أو يمكنك مراجعة الإدارة لتفعيل التغيير.',
    accounts_count: res.results.length,
  };
}

export async function confirmPasswordReset(
  db: D1Database,
  identifier: string,
  otpCode: string,
  newPassword: string
): Promise<{ reset: boolean }> {
  const clean = identifier.trim();
  const nowIso = new Date().toISOString().slice(0, 19) + 'Z';

  const row = await db
    .prepare(
      `SELECT pr.id AS reset_id, pr.user_id, pr.expires_at
       FROM password_reset_requests pr
       JOIN users u ON u.id = pr.user_id
       LEFT JOIN students s ON s.user_id = u.id
       WHERE pr.status = 'pending'
         AND pr.otp_code = ?
         AND (pr.identifier = ? OR u.phone = ? OR LOWER(u.email) = LOWER(?) OR UPPER(s.student_code) = UPPER(?))
       ORDER BY pr.id DESC
       LIMIT 1`
    )
    .bind(otpCode.trim(), clean, clean, clean, clean)
    .first<{ reset_id: number; user_id: number; expires_at: string }>();

  if (!row) {
    throw new AppError('رمز الاستعادة غير صحيح أو منتهي الصلاحية', 400, 'INVALID_OTP');
  }
  if (row.expires_at < nowIso) {
    await db
      .prepare("UPDATE password_reset_requests SET status = 'expired' WHERE id = ?")
      .bind(row.reset_id)
      .run();
    throw new AppError('انتهت صلاحية رمز الاستعادة، اطلب رمزاً جديداً', 400, 'OTP_EXPIRED');
  }

  const newHash = await hashPassword(newPassword);
  await db.batch([
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(newHash, row.user_id),
    db.prepare("UPDATE password_reset_requests SET status = 'completed' WHERE id = ?").bind(row.reset_id),
  ]);
  void logAudit(db, { id: row.user_id, name: clean, role: 'user' }, 'PASSWORD_RESET_COMPLETE', 'users', row.user_id, 'Password updated via OTP');

  return { reset: true };
}
