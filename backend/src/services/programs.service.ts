import { AppError } from '../utils/response';

export type ProgramCategory = 'quran_ijazah' | 'tajweed_course' | 'hadith_ijazah';
export type EnrollmentStatus = 'pending' | 'approved' | 'active' | 'completed' | 'rejected';

export interface ScientificProgramInput {
  title: string;
  category: ProgramCategory;
  description?: string;
  target_audience?: string;
  age_group?: string;
  conditions?: string;
  duration?: string;
  fees?: string;
  teacher_name?: string;
  sanad_details?: string;
  riwayat_or_books?: string;
  levels_text?: string;
  is_active?: boolean;
}

export async function listPrograms(db: D1Database, includeInactive = false) {
  const sql = includeInactive
    ? 'SELECT * FROM scientific_programs ORDER BY id ASC'
    : 'SELECT * FROM scientific_programs WHERE is_active = 1 ORDER BY id ASC';
  const res = await db.prepare(sql).all();
  return res.results;
}

export async function createProgram(db: D1Database, input: ScientificProgramInput) {
  const res = await db
    .prepare(
      `INSERT INTO scientific_programs (
        title, category, description, target_audience, age_group, conditions,
        duration, fees, teacher_name, sanad_details, riwayat_or_books, levels_text, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      input.title.trim(),
      input.category,
      (input.description ?? '').trim(),
      (input.target_audience ?? '').trim(),
      (input.age_group ?? '').trim(),
      (input.conditions ?? '').trim(),
      (input.duration ?? '').trim(),
      (input.fees ?? '').trim(),
      (input.teacher_name ?? '').trim(),
      (input.sanad_details ?? '').trim(),
      (input.riwayat_or_books ?? '').trim(),
      (input.levels_text ?? '').trim(),
      input.is_active === false ? 0 : 1
    )
    .run();

  return db
    .prepare('SELECT * FROM scientific_programs WHERE id = ?')
    .bind(res.meta.last_row_id)
    .first();
}

export async function updateProgram(db: D1Database, id: number, input: Partial<ScientificProgramInput>) {
  const existing = await db.prepare('SELECT * FROM scientific_programs WHERE id = ?').bind(id).first();
  if (!existing) {
    throw new AppError('البرنامج غير موجود', 404, 'PROGRAM_NOT_FOUND');
  }

  const fields: string[] = [];
  const binds: Array<string | number> = [];

  const strKeys: Array<keyof ScientificProgramInput> = [
    'title',
    'category',
    'description',
    'target_audience',
    'age_group',
    'conditions',
    'duration',
    'fees',
    'teacher_name',
    'sanad_details',
    'riwayat_or_books',
    'levels_text',
  ];

  for (const key of strKeys) {
    const val = input[key];
    if (typeof val === 'string') {
      fields.push(`${key} = ?`);
      binds.push(val.trim());
    }
  }

  if (typeof input.is_active === 'boolean') {
    fields.push('is_active = ?');
    binds.push(input.is_active ? 1 : 0);
  }

  if (fields.length === 0) return existing;

  binds.push(id);
  await db
    .prepare(`UPDATE scientific_programs SET ${fields.join(', ')} WHERE id = ?`)
    .bind(...binds)
    .run();

  return db.prepare('SELECT * FROM scientific_programs WHERE id = ?').bind(id).first();
}

export async function deleteProgram(db: D1Database, id: number) {
  await db.prepare('DELETE FROM scientific_programs WHERE id = ?').bind(id).run();
}

export async function enrollInProgram(
  db: D1Database,
  programId: number,
  input: {
    student_id?: number | null;
    applicant_name: string;
    applicant_phone: string;
    age?: number | null;
    current_level?: string;
    notes?: string;
  }
) {
  const prog = await db
    .prepare('SELECT id, title FROM scientific_programs WHERE id = ? AND is_active = 1')
    .bind(programId)
    .first<{ id: number; title: string }>();
  if (!prog) {
    throw new AppError('البرنامج غير متاح حاليًا', 404, 'PROGRAM_NOT_FOUND');
  }

  const res = await db
    .prepare(
      `INSERT INTO program_enrollments (
        program_id, student_id, applicant_name, applicant_phone, age, current_level, notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`
    )
    .bind(
      programId,
      input.student_id ?? null,
      input.applicant_name.trim(),
      input.applicant_phone.trim(),
      input.age ?? null,
      (input.current_level ?? '').trim(),
      (input.notes ?? '').trim()
    )
    .run();

  return db
    .prepare('SELECT * FROM program_enrollments WHERE id = ?')
    .bind(res.meta.last_row_id)
    .first();
}

export async function listProgramEnrollments(db: D1Database) {
  const res = await db
    .prepare(
      `SELECT pe.*, sp.title AS program_title, sp.category AS program_category
       FROM program_enrollments pe
       JOIN scientific_programs sp ON sp.id = pe.program_id
       ORDER BY pe.id DESC`
    )
    .all();
  return res.results;
}

export async function updateEnrollmentStatus(
  db: D1Database,
  enrollmentId: number,
  status: EnrollmentStatus
) {
  await db
    .prepare('UPDATE program_enrollments SET status = ? WHERE id = ?')
    .bind(status, enrollmentId)
    .run();
  return db.prepare('SELECT * FROM program_enrollments WHERE id = ?').bind(enrollmentId).first();
}
