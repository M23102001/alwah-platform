import { AppError } from '../utils/response';

export const BRANCHES = ['المنشأة الجديدة', 'تاج العجم'] as const;

export async function assertTreasuryAccess(db: D1Database, userId: number, role: string) {
  if (role === 'admin') return;
  if (role === 'teacher') {
    const row = await db
      .prepare('SELECT can_collect_fees FROM users WHERE id = ? AND is_active = 1')
      .bind(userId)
      .first<{ can_collect_fees: number }>();
    if (row?.can_collect_fees === 1) return;
  }
  throw new AppError('ليس لديك صلاحية الوصول للخزنة وتحصيل المصروفات', 403, 'FORBIDDEN');
}

export async function getTreasurySummary(db: D1Database, month: string, branch?: string) {
  const validBranch = branch && (branch === 'المنشأة الجديدة' || branch === 'تاج العجم') ? branch : null;

  const studentsStmt = db.prepare(
    `SELECT s.id AS student_id, u.name, s.student_code, s.attendance_mode, s.fee_type, s.monthly_fee, s.branch
     FROM students s
     JOIN users u ON u.id = s.user_id
     WHERE s.status = 'active' AND u.is_active = 1 ${validBranch ? 'AND s.branch = ?' : ''}
     ORDER BY u.name ASC`
  );

  const [studentsRes, paymentsRes, financesRes, salariesRes, advancesRes] = await Promise.all([
    (validBranch ? studentsStmt.bind(validBranch) : studentsStmt).all<{
      student_id: number;
      name: string;
      student_code: string;
      attendance_mode: 'online' | 'offline';
      fee_type: 'paid' | 'exempt';
      monthly_fee: number;
      branch: string;
    }>(),
    db
      .prepare(
        `SELECT sp.*, u.name AS student_name, s.student_code, col.name AS collector_name
         FROM student_payments sp
         JOIN students s ON s.id = sp.student_id
         JOIN users u ON u.id = s.user_id
         LEFT JOIN users col ON col.id = sp.collected_by
         WHERE sp.month = ? ${validBranch ? 'AND sp.branch = ?' : ''}
         ORDER BY sp.id DESC`
      )
      .bind(...(validBranch ? [month, validBranch] : [month]))
      .all<{
        id: number;
        student_id: number;
        month: string;
        fee_kind: 'monthly' | 'revision' | 'other';
        amount: number;
        branch: string;
        collected_by: number | null;
        collector_name: string | null;
        student_name: string;
        student_code: string;
        notes: string;
        paid_at: string;
      }>(),
    db
      .prepare(
        `SELECT f.*, col.name AS collector_name
         FROM finances f
         LEFT JOIN users col ON col.id = f.collected_by
         WHERE f.date LIKE ? ${validBranch ? 'AND f.branch = ?' : ''}`
      )
      .bind(...(validBranch ? [`${month}%`, validBranch] : [`${month}%`]))
      .all<{
        id: number;
        type: 'income' | 'expense';
        category: string;
        amount: number;
        branch: string;
        collected_by: number | null;
        collector_name: string | null;
        date: string;
      }>(),
    db
      .prepare(
        `SELECT COALESCE(SUM(base_salary + bonuses - deductions), 0) AS expected_salaries,
                COALESCE(SUM(CASE WHEN paid_status = 'paid' THEN base_salary + bonuses - deductions ELSE 0 END), 0) AS paid_salaries
         FROM staff_salaries
         WHERE month = ? ${validBranch ? 'AND branch = ?' : ''}`
      )
      .bind(...(validBranch ? [month, validBranch] : [month]))
      .first<{ expected_salaries: number; paid_salaries: number }>(),
    db
      .prepare(
        `SELECT sa.*, u.name AS staff_name, u.role AS staff_role
         FROM staff_advances sa
         JOIN users u ON u.id = sa.user_id
         WHERE sa.month = ? ${validBranch ? 'AND sa.branch = ?' : ''}
         ORDER BY sa.id DESC`
      )
      .bind(...(validBranch ? [month, validBranch] : [month]))
      .all<{
        id: number;
        user_id: number;
        staff_name: string;
        staff_role: string;
        amount: number;
        month: string;
        branch: string;
        reason: string;
        status: 'open' | 'deducted' | 'repaid';
        created_at: string;
      }>(),
  ]);

  const paidByStudent = new Map<number, { monthly: number; revision: number; total: number }>();
  let collectedTuition = 0;
  let revisionCollected = 0;

  for (const p of paymentsRes.results) {
    const cur = paidByStudent.get(p.student_id) ?? { monthly: 0, revision: 0, total: 0 };
    cur.total += Number(p.amount || 0);
    if (p.fee_kind === 'revision') {
      cur.revision += Number(p.amount || 0);
      revisionCollected += Number(p.amount || 0);
    } else {
      cur.monthly += Number(p.amount || 0);
      collectedTuition += Number(p.amount || 0);
    }
    paidByStudent.set(p.student_id, cur);
  }

  let expectedTuition = 0;
  let exemptCount = 0;
  const paidStudents: Array<{
    student_id: number;
    name: string;
    student_code: string;
    branch: string;
    monthly_fee: number;
    paid_amount: number;
    revision_amount: number;
  }> = [];
  const unpaidStudents: Array<{
    student_id: number;
    name: string;
    student_code: string;
    branch: string;
    attendance_mode: 'online' | 'offline';
    monthly_fee: number;
    paid_amount: number;
    remaining: number;
  }> = [];

  for (const st of studentsRes.results) {
    if (st.fee_type === 'exempt') {
      exemptCount++;
      continue;
    }
    const fee = Number(st.monthly_fee || 0);
    expectedTuition += fee;
    const paid = paidByStudent.get(st.student_id) ?? { monthly: 0, revision: 0, total: 0 };
    if (paid.monthly >= fee && fee > 0) {
      paidStudents.push({
        student_id: st.student_id,
        name: st.name,
        student_code: st.student_code,
        branch: st.branch,
        monthly_fee: fee,
        paid_amount: paid.monthly,
        revision_amount: paid.revision,
      });
    } else {
      unpaidStudents.push({
        student_id: st.student_id,
        name: st.name,
        student_code: st.student_code,
        branch: st.branch,
        attendance_mode: st.attendance_mode,
        monthly_fee: fee,
        paid_amount: paid.monthly,
        remaining: Math.max(0, fee - paid.monthly),
      });
    }
  }

  let totalIncome = 0;
  let totalExpenses = 0;
  const collectorMap = new Map<
    number,
    { collector_id: number; collector_name: string; collected: number; expenses: number; net_cash: number }
  >();

  for (const f of financesRes.results) {
    const amt = Number(f.amount || 0);
    if (f.type === 'income') totalIncome += amt;
    else totalExpenses += amt;

    if (f.collected_by) {
      const c = collectorMap.get(f.collected_by) ?? {
        collector_id: f.collected_by,
        collector_name: f.collector_name ?? `موظف #${f.collected_by}`,
        collected: 0,
        expenses: 0,
        net_cash: 0,
      };
      if (f.type === 'income') c.collected += amt;
      else c.expenses += amt;
      c.net_cash = c.collected - c.expenses;
      collectorMap.set(f.collected_by, c);
    }
  }

  const openAdvances = advancesRes.results
    .filter((a) => a.status === 'open')
    .reduce((sum, a) => sum + Number(a.amount || 0), 0);

  const expectedSalaries = salariesRes?.expected_salaries ?? 0;
  const paidSalaries = salariesRes?.paid_salaries ?? 0;
  const netSafe = totalIncome - totalExpenses - paidSalaries - openAdvances;

  // Separate per-branch breakdown when viewing all branches so accounts are NEVER mixed
  let branchesBreakdown: Array<{
    branch: string;
    expected_tuition: number;
    total_income: number;
    total_expenses: number;
    open_advances: number;
    net_safe: number;
  }> = [];

  if (!validBranch) {
    branchesBreakdown = await Promise.all(
      BRANCHES.map(async (b) => {
        const sub = await getTreasurySummary(db, month, b);
        return {
          branch: b,
          expected_tuition: sub.expected_tuition,
          total_income: sub.total_income,
          total_expenses: sub.total_expenses,
          open_advances: sub.open_advances,
          net_safe: sub.net_safe,
        };
      })
    );
  }

  return {
    month,
    branch: validBranch ?? 'all',
    expected_tuition: expectedTuition,
    collected_tuition: collectedTuition,
    revision_collected: revisionCollected,
    remaining_tuition: Math.max(0, expectedTuition - collectedTuition),
    paid_count: paidStudents.length,
    unpaid_count: unpaidStudents.length,
    exempt_count: exemptCount,
    total_income: totalIncome,
    total_expenses: totalExpenses,
    expected_salaries: expectedSalaries,
    paid_salaries: paidSalaries,
    open_advances: openAdvances,
    net_safe: netSafe,
    branches_breakdown: branchesBreakdown,
    collectors: Array.from(collectorMap.values()),
    paid_students: paidStudents,
    unpaid_students: unpaidStudents,
    recent_payments: paymentsRes.results.slice(0, 50),
    advances: advancesRes.results,
  };
}

export async function recordStudentPayment(
  db: D1Database,
  collectorId: number,
  input: {
    student_id: number;
    month: string;
    fee_kind: 'monthly' | 'revision' | 'other';
    amount: number;
    notes?: string;
    paid_at?: string;
  }
) {
  const st = await db
    .prepare(
      `SELECT s.id, u.name, s.student_code, s.branch
       FROM students s JOIN users u ON u.id = s.user_id
       WHERE s.id = ?`
    )
    .bind(input.student_id)
    .first<{ id: number; name: string; student_code: string; branch: string }>();
  if (!st) throw new AppError('الطالب غير موجود', 404, 'STUDENT_NOT_FOUND');

  const paidAt = input.paid_at?.trim() || new Date().toISOString().slice(0, 10);
  const branch = st.branch || 'المنشأة الجديدة';
  const category =
    input.fee_kind === 'revision'
      ? 'رسوم مراجعة'
      : input.fee_kind === 'monthly'
        ? 'اشتراك شهري'
        : 'تحصيل آخر';
  const desc = `${category}: ${st.name} (${st.student_code}) — ${branch} — شهر ${input.month}${input.notes ? ` — ${input.notes}` : ''}`;

  await db.batch([
    db
      .prepare(
        `INSERT INTO student_payments (student_id, month, fee_kind, amount, branch, collected_by, notes, paid_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(input.student_id, input.month, input.fee_kind, input.amount, branch, collectorId, input.notes ?? '', paidAt),
    db
      .prepare(
        `INSERT INTO finances (type, category, amount, description, date, branch, collected_by)
         VALUES ('income', ?, ?, ?, ?, ?, ?)`
      )
      .bind(category, input.amount, desc, paidAt, branch, collectorId),
  ]);

  return { recorded: true };
}

export async function createStaffAdvance(
  db: D1Database,
  actorId: number,
  input: { user_id: number; amount: number; month: string; reason?: string; branch?: string }
) {
  const uRow = await db.prepare('SELECT branch FROM users WHERE id = ?').bind(input.user_id).first<{ branch: string }>();
  const branch = input.branch || uRow?.branch || 'المنشأة الجديدة';
  const res = await db
    .prepare(
      `INSERT INTO staff_advances (user_id, amount, month, branch, reason, status, created_by)
       VALUES (?, ?, ?, ?, ?, 'open', ?)`
    )
    .bind(input.user_id, input.amount, input.month, branch, input.reason ?? '', actorId)
    .run();
  return db.prepare('SELECT * FROM staff_advances WHERE id = ?').bind(res.meta.last_row_id).first();
}

export async function updateStaffAdvanceStatus(
  db: D1Database,
  id: number,
  status: 'open' | 'deducted' | 'repaid'
) {
  await db.prepare('UPDATE staff_advances SET status = ? WHERE id = ?').bind(status, id).run();
  return db.prepare('SELECT * FROM staff_advances WHERE id = ?').bind(id).first();
}
