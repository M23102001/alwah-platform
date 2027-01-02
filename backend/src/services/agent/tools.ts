import type { AuthUser } from '../../types/env';
import type { GenUiNode } from '../genui/blocks';
import {
  academyOverviewUi,
  attendanceUi,
  ayahCarouselUi,
  classesTableUi,
  financeUi,
  knowledgeFlashcardsUi,
  memorizationPlanUi,
  studentReportUi,
  studentsTableUi,
  studyCycleFlowUi,
  surahOrderQuizUi,
} from '../genui/from-tools';

export type AgentLang = 'ar' | 'en';

export interface ToolContext {
  db: D1Database;
  user: AuthUser;
  lang: AgentLang;
}

export interface ToolPreviewRow {
  label: string;
  value: string;
}

export interface ToolResult {
  summary: string;
  forModel: string;
  preview?: ToolPreviewRow[];
  /** Declarative UI blocks rendered by the frontend registry (never HTML). */
  ui?: GenUiNode[];
}

export interface AgentTool {
  name: string;
  titleAr: string;
  titleEn: string;
  icon: string;
  description: string;
  parameters: Record<string, unknown>;
  run: (ctx: ToolContext, args: Record<string, unknown>) => Promise<ToolResult>;
}

const GRADE_LABELS: Record<string, string> = {
  'امتياز': 'ممتاز',
  'جيد جداً': 'جيد جدًا',
  'جيد': 'جيد',
  'مقبول': 'مقبول',
  'ضعيف (إعادة)': 'ضعيف (إعادة)',
};

function str(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  return typeof value === 'string' ? value.trim() : '';
}

function num(args: Record<string, unknown>, key: string): number | null {
  const value = args[key];
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function surahLabel(name: string): string {
  return name.replace(/^سُورَةُ\s+/, '').replace(/^سورة\s+/, '').replace(/^سُورَة\s+/, '').trim();
}

function money(value: number): string {
  return `${Math.round(value).toLocaleString('en-US')} ج.م`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function monthStartIso(): string {
  return `${todayIso().slice(0, 8)}01`;
}

export function normalizeArabic(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ـ/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function studentScope(ctx: ToolContext): { clause: string; binds: unknown[] } {
  const { user } = ctx;
  if (user.role === 'admin') return { clause: '', binds: [] };
  if (user.role === 'teacher') {
    return {
      clause:
        ' AND (c.teacher_id = ? OR EXISTS (SELECT 1 FROM daily_recitations dr WHERE dr.student_id = s.id AND dr.teacher_id = ?))',
      binds: [user.id, user.id],
    };
  }
  if (user.role === 'student') {
    return { clause: ' AND s.id = ?', binds: [user.studentId ?? -1] };
  }
  if (user.role === 'parent') {
    return {
      clause: ' AND EXISTS (SELECT 1 FROM parent_students ps WHERE ps.parent_user_id = ? AND ps.student_id = s.id)',
      binds: [user.id],
    };
  }
  return { clause: ' AND 1 = 0', binds: [] };
}

interface SurahRow {
  number: number;
  name_ar: string;
  ayah_count: number;
}

async function findSurah(db: D1Database, args: Record<string, unknown>): Promise<SurahRow | null> {
  const surahNumber = num(args, 'surah_number');
  if (surahNumber) {
    const row = await db
      .prepare('SELECT number, name_ar, ayah_count FROM quran_surahs WHERE number = ?')
      .bind(surahNumber)
      .first<SurahRow>();
    if (row) return row;
  }

  const raw = str(args, 'surah_name') || str(args, 'query');
  if (!raw) return null;
  const normalized = normalizeArabic(raw).replace(/^سوره\s+/, '');
  const words = normalized.split(/\s+/).filter(Boolean);
  const all = await db
    .prepare('SELECT number, name_ar, ayah_count FROM quran_surahs ORDER BY number ASC')
    .all<SurahRow>();
  const cleanNames = all.results.map((surah) => ({
    surah,
    clean: normalizeArabic(surahLabel(surah.name_ar)).replace(/^سوره\s+/, ''),
  }));

  // Exact word match first so short names (ص، ق، ن) never match as substrings.
  for (const entry of cleanNames) {
    if (entry.clean && words.includes(entry.clean)) return entry.surah;
  }
  for (const entry of cleanNames) {
    if (entry.clean.length >= 4 && normalized.includes(entry.clean)) return entry.surah;
  }
  for (const entry of cleanNames) {
    if (entry.clean.length >= 4 && words.some((word) => word.length >= 4 && entry.clean.startsWith(word))) {
      return entry.surah;
    }
  }
  return null;
}

const academyOverview: AgentTool = {
  name: 'academy_overview',
  titleAr: 'قراءة لوحة الأكاديمية',
  titleEn: 'Read academy overview',
  icon: 'layout-dashboard',
  description:
    'Reads live counters for the academy: students, circles, teachers, today recitations and this month finances.',
  parameters: { type: 'OBJECT', properties: {} },
  async run(ctx) {
    const monthStart = monthStartIso();
    const row = await ctx.db
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM students WHERE status = 'active') AS active_students,
          (SELECT COUNT(*) FROM students) AS total_students,
          (SELECT COUNT(*) FROM classes) AS classes,
          (SELECT COUNT(*) FROM users WHERE role = 'teacher' AND is_active = 1) AS teachers,
          (SELECT COUNT(*) FROM daily_recitations WHERE date = ?) AS today_recitations,
          (SELECT COALESCE(SUM(amount), 0) FROM finances WHERE type = 'income' AND date >= ?) AS income_month,
          (SELECT COALESCE(SUM(amount), 0) FROM finances WHERE type = 'expense' AND date >= ?) AS expense_month`
      )
      .bind(todayIso(), monthStart, monthStart)
      .first<{
        active_students: number;
        total_students: number;
        classes: number;
        teachers: number;
        today_recitations: number;
        income_month: number;
        expense_month: number;
      }>();

    const data = {
      active_students: row?.active_students ?? 0,
      total_students: row?.total_students ?? 0,
      classes: row?.classes ?? 0,
      teachers: row?.teachers ?? 0,
      today_recitations: row?.today_recitations ?? 0,
      income_month: row?.income_month ?? 0,
      expense_month: row?.expense_month ?? 0,
    };
    const net = data.income_month - data.expense_month;

    return {
      summary: `${data.active_students} طالب نشط • ${data.classes} حلقة • ${data.today_recitations} تسميع اليوم`,
      forModel: [
        '### لوحة الأكاديمية (بيانات حقيقية من قاعدة البيانات)',
        `- الطلاب النشطون: ${data.active_students} (الإجمالي ${data.total_students})`,
        `- الحلقات: ${data.classes}`,
        `- المعلمون النشطون: ${data.teachers}`,
        `- تسميعات اليوم: ${data.today_recitations}`,
        `- إيرادات الشهر: ${money(data.income_month)} | المصروفات: ${money(data.expense_month)} | الصافي: ${money(net)}`,
      ].join('\n'),
      preview: [
        { label: 'طلاب نشطون', value: String(data.active_students) },
        { label: 'حلقات', value: String(data.classes) },
        { label: 'تسميع اليوم', value: String(data.today_recitations) },
        { label: 'صافي الشهر', value: money(net) },
      ],
      ui: academyOverviewUi(
        {
          activeStudents: data.active_students,
          totalStudents: data.total_students,
          classes: data.classes,
          teachers: data.teachers,
          todayRecitations: data.today_recitations,
          incomeMonth: data.income_month,
          expenseMonth: data.expense_month,
        },
        ctx.lang
      ),
    };
  },
};

const listStudents: AgentTool = {
  name: 'list_students',
  titleAr: 'استعراض قائمة الطلاب',
  titleEn: 'List students',
  icon: 'users',
  description: 'Lists students visible to the current user, optionally filtered by name or code.',
  parameters: {
    type: 'OBJECT',
    properties: {
      query: { type: 'STRING', description: 'Name or student code fragment' },
      limit: { type: 'NUMBER', description: 'Max rows (default 10, max 30)' },
    },
  },
  async run(ctx, args) {
    const scope = studentScope(ctx);
    const query = str(args, 'query');
    const limit = Math.min(Math.max(num(args, 'limit') ?? 10, 1), 30);
    const binds: unknown[] = [...scope.binds];
    let sql = `SELECT s.id, s.student_code, s.branch,
                      u.name, c.name AS class_name, qs.name_ar AS surah_name
               FROM students s
               JOIN users u ON u.id = s.user_id
               LEFT JOIN classes c ON c.id = s.class_id
               LEFT JOIN quran_surahs qs ON qs.number = s.current_surah
               WHERE s.status = 'active'${scope.clause}`;
    if (query) {
      sql += ' AND (u.name LIKE ? OR s.student_code LIKE ?)';
      binds.push(`%${query}%`, `%${query}%`);
    }
    sql += ' ORDER BY u.name ASC LIMIT ?';
    binds.push(limit);

    const rows = await ctx.db.prepare(sql).bind(...binds).all<{
      student_code: string;
      name: string;
      class_name: string | null;
      surah_name: string | null;
      branch: string;
    }>();

    if (rows.results.length === 0) {
      return {
        summary: 'لا توجد نتائج مطابقة',
        forModel: '### الطلاب\nلا يوجد طلاب مطابقون للبحث في نطاق صلاحياتك.',
      };
    }

    return {
      summary: `${rows.results.length} طالب`,
      forModel: [
        '### الطلاب',
        ...rows.results.map(
          (r) =>
            `- ${r.name} (${r.student_code}) — ${r.class_name ?? 'بدون حلقة'} — يحفظ: ${r.surah_name ? surahLabel(r.surah_name) : 'غير محدد'} — ${r.branch}`
        ),
      ].join('\n'),
      preview: rows.results.slice(0, 4).map((r) => ({ label: r.name, value: r.class_name ?? r.student_code })),
      ui: studentsTableUi(
        rows.results.map((r) => ({
          code: r.student_code,
          name: r.name,
          className: r.class_name,
          surah: r.surah_name ? surahLabel(r.surah_name) : null,
          branch: r.branch,
        })),
        ctx.lang
      ),
    };
  },
};

const studentReport: AgentTool = {
  name: 'student_report',
  titleAr: 'تجميع تقرير الطالب',
  titleEn: 'Build student report',
  icon: 'user-search',
  description:
    'Builds a full report for one student: circle, teacher, last recitations, exam scores, attendance and payments.',
  parameters: {
    type: 'OBJECT',
    properties: { student: { type: 'STRING', description: 'Student name or code' } },
    required: ['student'],
  },
  async run(ctx, args) {
    const term = str(args, 'student');
    if (!term) throw new Error('اسم الطالب مطلوب');
    const scope = studentScope(ctx);
    const student = await ctx.db
      .prepare(
        `SELECT s.id, s.student_code, s.branch, s.attendance_mode, s.monthly_fee, s.fee_type,
                u.name, c.name AS class_name, t.name AS teacher_name, qs.name_ar AS surah_name
         FROM students s
         JOIN users u ON u.id = s.user_id
         LEFT JOIN classes c ON c.id = s.class_id
         LEFT JOIN users t ON t.id = c.teacher_id
         LEFT JOIN quran_surahs qs ON qs.number = s.current_surah
         WHERE (u.name LIKE ? OR s.student_code = ?)${scope.clause}
         LIMIT 1`
      )
      .bind(`%${term}%`, term, ...scope.binds)
      .first<{
        id: number;
        student_code: string;
        branch: string;
        attendance_mode: string;
        monthly_fee: number;
        fee_type: string;
        name: string;
        class_name: string | null;
        teacher_name: string | null;
        surah_name: string | null;
      }>();

    if (!student) {
      return {
        summary: `لم يتم العثور على «${term}»`,
        forModel: `### تقرير الطالب\nلا يوجد طالب بهذا الاسم أو الكود داخل نطاق صلاحياتك: «${term}».`,
      };
    }

    const [recitations, exams, attendance, paid] = await Promise.all([
      ctx.db
        .prepare(
          `SELECT date, lawh_grade, madi1_grade
           FROM daily_recitations WHERE student_id = ? ORDER BY date DESC LIMIT 5`
        )
        .bind(student.id)
        .all<{ date: string; lawh_grade: string; madi1_grade: string | null }>(),
      ctx.db
        .prepare(
          `SELECT COUNT(*) AS total, COALESCE(SUM(passed), 0) AS passed, COALESCE(AVG(score), 0) AS avg_score
           FROM surah_exams WHERE student_id = ?`
        )
        .bind(student.id)
        .first<{ total: number; passed: number; avg_score: number }>(),
      ctx.db
        .prepare(
          `SELECT COUNT(DISTINCT date) AS days FROM daily_recitations WHERE student_id = ? AND date >= date('now', '-30 day')`
        )
        .bind(student.id)
        .first<{ days: number }>(),
      ctx.db
        .prepare(
          `SELECT COALESCE(SUM(amount), 0) AS total FROM student_payments WHERE student_id = ? AND substr(paid_at, 1, 7) = ?`
        )
        .bind(student.id, todayIso().slice(0, 7))
        .first<{ total: number }>(),
    ]);

    const examInfo = exams ?? { total: 0, passed: 0, avg_score: 0 };
    const attendanceDays = attendance?.days ?? 0;
    const lastRecitation = recitations.results[0];

    return {
      summary: `${student.name} • ${recitations.results.length} تسميع مسجّل • ${examInfo.total} اختبار`,
      forModel: [
        `### تقرير الطالب: ${student.name} (${student.student_code})`,
        `- الحلقة: ${student.class_name ?? 'غير محددة'} | المعلم: ${student.teacher_name ?? 'غير محدد'}`,
        `- الفرع: ${student.branch} | نظام الحضور: ${student.attendance_mode === 'online' ? 'أونلاين' : 'بالمقر'}`,
        `- السورة الحالية: ${student.surah_name ? surahLabel(student.surah_name) : 'غير محددة'}`,
        `- الرسوم: ${student.fee_type === 'exempt' ? 'معفي' : money(student.monthly_fee)} | المدفوع هذا الشهر: ${money(paid?.total ?? 0)}`,
        `- الاختبارات: ${examInfo.total} اختبار، نجح ${examInfo.passed}، متوسط الدرجات ${Math.round(examInfo.avg_score)}%`,
        `- أيام الحضور آخر 30 يوماً: ${attendanceDays}`,
        recitations.results.length
          ? `- آخر التسميعات:\n${recitations.results
              .map(
                (r) =>
                  `  • ${r.date} — اللوح: ${GRADE_LABELS[r.lawh_grade] ?? r.lawh_grade}${
                    r.madi1_grade ? ` | الماضي: ${GRADE_LABELS[r.madi1_grade] ?? r.madi1_grade}` : ''
                  }`
              )
              .join('\n')}`
          : '- لا توجد تسميعات مسجّلة بعد.',
      ].join('\n'),
      preview: [
        { label: 'الحلقة', value: student.class_name ?? '—' },
        { label: 'المعلم', value: student.teacher_name ?? '—' },
        { label: 'متوسط الاختبارات', value: `${Math.round(examInfo.avg_score)}%` },
        { label: 'حضور 30 يوم', value: `${attendanceDays} يوم` },
        { label: 'آخر تسميع', value: lastRecitation?.date ?? '—' },
      ],
      ui: studentReportUi(
        {
          name: student.name,
          code: student.student_code,
          className: student.class_name,
          teacherName: student.teacher_name,
          branch: student.branch,
          attendanceMode: student.attendance_mode,
          feeLabel: student.fee_type === 'exempt' ? 'معفي' : money(student.monthly_fee),
          paidThisMonth: paid?.total ?? 0,
          surah: student.surah_name ? surahLabel(student.surah_name) : null,
          exams: { total: examInfo.total, passed: examInfo.passed, avgScore: examInfo.avg_score },
          attendanceDays,
          recitations: recitations.results.map((r) => ({
            date: r.date,
            lawh: GRADE_LABELS[r.lawh_grade] ?? r.lawh_grade,
            madi: r.madi1_grade ? GRADE_LABELS[r.madi1_grade] ?? r.madi1_grade : null,
          })),
        },
        ctx.lang
      ),
    };
  },
};

const attendanceToday: AgentTool = {
  name: 'attendance_today',
  titleAr: 'تحليل الحضور والغياب',
  titleEn: 'Analyse attendance',
  icon: 'calendar-check',
  description: 'Compares active students against recorded recitations for a given day to find absences.',
  parameters: {
    type: 'OBJECT',
    properties: { date: { type: 'STRING', description: 'YYYY-MM-DD, defaults to today' } },
  },
  async run(ctx, args) {
    const date = str(args, 'date') || todayIso();
    const scope = studentScope(ctx);
    const rows = await ctx.db
      .prepare(
        `SELECT u.name,
                EXISTS (SELECT 1 FROM daily_recitations dr WHERE dr.student_id = s.id AND dr.date = ?) AS present
         FROM students s
         JOIN users u ON u.id = s.user_id
         LEFT JOIN classes c ON c.id = s.class_id
         WHERE s.status = 'active'${scope.clause}
         ORDER BY u.name ASC`
      )
      .bind(date, ...scope.binds)
      .all<{ name: string; present: number }>();

    const present = rows.results.filter((r) => r.present === 1);
    const absent = rows.results.filter((r) => r.present !== 1);

    return {
      summary: `حضر ${present.length} من ${rows.results.length} — غياب ${absent.length}`,
      forModel: [
        `### الحضور بتاريخ ${date}`,
        `- الحاضرون: ${present.length} من ${rows.results.length}`,
        `- الغائبون (${absent.length}): ${absent.length ? absent.map((r) => r.name).join('، ') : 'لا يوجد'}`,
      ].join('\n'),
      preview: [
        { label: 'حاضر', value: String(present.length) },
        { label: 'غائب', value: String(absent.length) },
      ],
      ui: attendanceUi(
        {
          date,
          present: present.length,
          absent: absent.map((r) => r.name),
          total: rows.results.length,
        },
        ctx.lang
      ),
    };
  },
};

const financeSummary: AgentTool = {
  name: 'finance_summary',
  titleAr: 'مراجعة البيانات المالية',
  titleEn: 'Review finances',
  icon: 'wallet',
  description: 'Reads income, expenses and net balance for the current month plus the latest transactions.',
  parameters: {
    type: 'OBJECT',
    properties: { month: { type: 'STRING', description: 'YYYY-MM, defaults to current month' } },
  },
  async run(ctx, args) {
    if (ctx.user.role !== 'admin' && ctx.user.role !== 'teacher') {
      return {
        summary: 'غير متاح لهذا الدور',
        forModel: '### المالية\nالبيانات المالية متاحة للإدارة فقط.',
      };
    }
    const month = str(args, 'month') || todayIso().slice(0, 7);
    const totals = await ctx.db
      .prepare(
        `SELECT type, COALESCE(SUM(amount), 0) AS total FROM finances
         WHERE substr(date, 1, 7) = ? GROUP BY type`
      )
      .bind(month)
      .all<{ type: string; total: number }>();
    const latest = await ctx.db
      .prepare('SELECT type, category, amount, date FROM finances ORDER BY date DESC, id DESC LIMIT 5')
      .all<{ type: string; category: string; amount: number; date: string }>();

    const income = totals.results.find((r) => r.type === 'income')?.total ?? 0;
    const expense = totals.results.find((r) => r.type === 'expense')?.total ?? 0;

    return {
      summary: `إيرادات ${money(income)} — مصروفات ${money(expense)}`,
      forModel: [
        `### المالية لشهر ${month}`,
        `- الإيرادات: ${money(income)}`,
        `- المصروفات: ${money(expense)}`,
        `- الصافي: ${money(income - expense)}`,
        '- آخر الحركات:',
        ...latest.results.map(
          (r) => `  • ${r.date} — ${r.type === 'income' ? 'إيراد' : 'مصروف'} (${r.category}) ${money(r.amount)}`
        ),
      ].join('\n'),
      preview: [
        { label: 'إيرادات', value: money(income) },
        { label: 'مصروفات', value: money(expense) },
        { label: 'الصافي', value: money(income - expense) },
      ],
      ui: financeUi(
        {
          month,
          income,
          expense,
          latest: latest.results.map((r) => ({
            date: r.date,
            type: r.type,
            category: r.category,
            amount: r.amount,
          })),
        },
        ctx.lang
      ),
    };
  },
};

const classesOverview: AgentTool = {
  name: 'classes_overview',
  titleAr: 'قراءة الحلقات والمعلمين',
  titleEn: 'Read circles & teachers',
  icon: 'layers',
  description: 'Lists circles with their teacher, schedule and number of enrolled students.',
  parameters: { type: 'OBJECT', properties: {} },
  async run(ctx) {
    const rows = await ctx.db
      .prepare(
        `SELECT c.name, c.schedule, t.name AS teacher_name,
                (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id AND s.status = 'active') AS students
         FROM classes c
         LEFT JOIN users t ON t.id = c.teacher_id
         ORDER BY c.name ASC`
      )
      .all<{ name: string; schedule: string; teacher_name: string | null; students: number }>();

    return {
      summary: `${rows.results.length} حلقة`,
      forModel: [
        '### الحلقات',
        ...rows.results.map(
          (r) => `- ${r.name} — المعلم: ${r.teacher_name ?? 'غير محدد'} — ${r.schedule} — ${r.students} طالب`
        ),
      ].join('\n'),
      preview: rows.results.slice(0, 4).map((r) => ({ label: r.name, value: `${r.students} طالب` })),
      ui: classesTableUi(
        rows.results.map((r) => ({
          name: r.name,
          teacher: r.teacher_name,
          schedule: r.schedule,
          students: r.students,
        })),
        ctx.lang
      ),
    };
  },
};

const surahInfo: AgentTool = {
  name: 'surah_info',
  titleAr: 'البحث في فهرس السور',
  titleEn: 'Look up a Surah',
  icon: 'book',
  description: 'Returns the number and verse count of a Surah, plus its opening verses.',
  parameters: {
    type: 'OBJECT',
    properties: {
      surah_name: { type: 'STRING', description: 'Arabic Surah name' },
      surah_number: { type: 'NUMBER', description: 'Surah number 1..114' },
    },
  },
  async run(ctx, args) {
    const surah = await findSurah(ctx.db, args);
    if (!surah) {
      return {
        summary: 'لم يتم التعرف على السورة',
        forModel: '### السور\nلم يتم العثور على سورة مطابقة. اطلب من المستخدم اسم السورة أو رقمها.',
      };
    }
    const detail = await ctx.db
      .prepare('SELECT ayahs_json FROM quran_surahs WHERE number = ?')
      .bind(surah.number)
      .first<{ ayahs_json: string }>();
    let opening = '';
    try {
      const ayahs = JSON.parse(detail?.ayahs_json ?? '[]') as Array<{ numberInSurah: number; text: string }>;
      opening = ayahs
        .slice(0, 3)
        .map((a) => `﴿${a.text}﴾ (${a.numberInSurah})`)
        .join(' ');
    } catch {
      opening = '';
    }

    return {
      summary: `سورة ${surahLabel(surah.name_ar)} — ${surah.ayah_count} آية`,
      forModel: [
        `### سورة ${surahLabel(surah.name_ar)}`,
        `- الرقم في المصحف: ${surah.number}`,
        `- عدد الآيات: ${surah.ayah_count}`,
        opening ? `- مطلع السورة: ${opening}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      preview: [
        { label: 'رقم السورة', value: String(surah.number) },
        { label: 'عدد الآيات', value: String(surah.ayah_count) },
      ],
    };
  },
};

const ayahLookup: AgentTool = {
  name: 'ayah_lookup',
  titleAr: 'استخراج الآيات من المصحف',
  titleEn: 'Extract verses',
  icon: 'quote',
  description: 'Extracts exact verses (with full tashkeel) from the Mushaf for a Surah and verse range.',
  parameters: {
    type: 'OBJECT',
    properties: {
      surah_name: { type: 'STRING' },
      surah_number: { type: 'NUMBER' },
      from: { type: 'NUMBER', description: 'First verse number' },
      to: { type: 'NUMBER', description: 'Last verse number' },
    },
  },
  async run(ctx, args) {
    const surah = await findSurah(ctx.db, args);
    if (!surah) {
      return { summary: 'لم يتم التعرف على السورة', forModel: '### الآيات\nلم يتم العثور على السورة المطلوبة.' };
    }
    const row = await ctx.db
      .prepare('SELECT ayahs_json FROM quran_surahs WHERE number = ?')
      .bind(surah.number)
      .first<{ ayahs_json: string }>();
    let ayahs: Array<{ numberInSurah: number; text: string }> = [];
    try {
      ayahs = (JSON.parse(row?.ayahs_json ?? '[]') as Array<{ numberInSurah: number; text: string }>) ?? [];
    } catch {
      ayahs = [];
    }
    const from = Math.max(1, num(args, 'from') ?? 1);
    const to = Math.min(surah.ayah_count, num(args, 'to') ?? Math.min(from + 4, surah.ayah_count));
    const slice = ayahs.filter((a) => a.numberInSurah >= from && a.numberInSurah <= to);

    return {
      summary: `${slice.length} آية من سورة ${surahLabel(surah.name_ar)}`,
      forModel: [
        `### سورة ${surahLabel(surah.name_ar)} (${from}–${to})`,
        ...slice.map((a) => `﴿${a.text}﴾ — الآية ${a.numberInSurah}`),
      ].join('\n'),
      preview: [
        { label: 'السورة', value: surahLabel(surah.name_ar) },
        { label: 'المدى', value: `${from}–${to}` },
      ],
      ui: ayahCarouselUi(surahLabel(surah.name_ar), slice, ctx.lang),
    };
  },
};

const knowledgeSearch: AgentTool = {
  name: 'knowledge_search',
  titleAr: 'البحث في المكتبة العلمية',
  titleEn: 'Search knowledge library',
  icon: 'library',
  description: 'Searches the approved academy knowledge base (tafsir, hadith, tajweed entries and sources).',
  parameters: {
    type: 'OBJECT',
    properties: { query: { type: 'STRING', description: 'Search keywords' } },
    required: ['query'],
  },
  async run(ctx, args) {
    const query = str(args, 'query');
    // D1 rejects long LIKE patterns; search a short keyword term with instr() instead.
    const term = query
      .replace(/[\u064B-\u065F\u0670-\u0673\u06D6-\u06ED]/g, '')
      .replace(/[^\p{L}\p{N} ]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .slice(0, 5)
      .join(' ')
      .slice(0, 40);
    const needle = (term || query.slice(0, 20)).toLowerCase();
    const entries = await ctx.db
      .prepare(
        `SELECT e.entry_type, e.title, e.content, s.title AS source_title
         FROM ai_knowledge_entries e
         LEFT JOIN ai_knowledge_sources s ON s.id = e.source_id
         WHERE e.is_approved = 1
           AND (instr(lower(e.title), ?) > 0 OR instr(lower(e.content), ?) > 0)
         ORDER BY e.id DESC LIMIT 6`
      )
      .bind(needle, needle)
      .all<{ entry_type: string; title: string; content: string; source_title: string | null }>();

    const sources = await ctx.db
      .prepare(
        `SELECT title, author, category FROM ai_knowledge_sources
         WHERE is_approved = 1
           AND (instr(lower(title), ?) > 0 OR instr(lower(author), ?) > 0 OR instr(lower(content_summary), ?) > 0)
         ORDER BY is_favorite DESC LIMIT 5`
      )
      .bind(needle, needle, needle)
      .all<{ title: string; author: string; category: string }>();

    if (entries.results.length === 0 && sources.results.length === 0) {
      return {
        summary: 'لا نتائج في المكتبة',
        forModel: `### المكتبة العلمية\nلا توجد مادة معتمدة مطابقة لـ «${query}».`,
      };
    }

    return {
      summary: `${entries.results.length} مادة + ${sources.results.length} مصدر`,
      forModel: [
        '### المكتبة العلمية',
        ...entries.results.map(
          (e) =>
            `- [${e.entry_type}] ${e.title}: ${e.content.slice(0, 320)}${e.source_title ? ` (${e.source_title})` : ''}`
        ),
        ...sources.results.map((s) => `- مصدر: ${s.title} — ${s.author} (${s.category})`),
      ].join('\n'),
      preview: entries.results.slice(0, 3).map((e) => ({ label: e.entry_type, value: e.title })),
      ui: knowledgeFlashcardsUi(entries.results, ctx.lang),
    };
  },
};

const memorizationPlan: AgentTool = {
  name: 'memorization_plan',
  titleAr: 'بناء خطة حفظ ومراجعة',
  titleEn: 'Build memorization plan',
  icon: 'target',
  description:
    'Builds a dated memorization plan (new portion + revision) for a Surah range based on daily capacity.',
  parameters: {
    type: 'OBJECT',
    properties: {
      surah_name: { type: 'STRING' },
      surah_number: { type: 'NUMBER' },
      from: { type: 'NUMBER' },
      to: { type: 'NUMBER' },
      ayahs_per_day: { type: 'NUMBER', description: 'New verses per day, default 5' },
      days_per_week: { type: 'NUMBER', description: 'Study days per week, default 6' },
    },
  },
  async run(ctx, args) {
    const surah = await findSurah(ctx.db, args);
    if (!surah) {
      return {
        summary: 'حدد السورة أولاً',
        forModel: '### خطة الحفظ\nلم يتم تحديد السورة، اطلب من المستخدم اسم السورة والمدى.',
      };
    }
    const from = Math.max(1, num(args, 'from') ?? 1);
    const to = Math.min(surah.ayah_count, num(args, 'to') ?? surah.ayah_count);
    const perDay = Math.min(Math.max(num(args, 'ayahs_per_day') ?? 5, 1), 40);
    const perWeek = Math.min(Math.max(num(args, 'days_per_week') ?? 6, 1), 7);
    const total = Math.max(to - from + 1, 0);
    const days = Math.max(1, Math.ceil(total / perDay));

    const start = Date.now();
    const steps: string[] = [];
    const planSteps: Array<{
      date: string;
      from: number;
      to: number;
      revisionFrom: number;
      revisionTo: number;
      ayahs: number;
    }> = [];
    let cursor = from;
    let dayIndex = 0;
    while (cursor <= to && steps.length < 30) {
      const date = new Date(start + dayIndex * 86_400_000);
      if (perWeek < 7 && date.getDay() === 5) {
        dayIndex += 1;
        continue;
      }
      const end = Math.min(to, cursor + perDay - 1);
      const revisionFrom = Math.max(from, cursor - perDay * 3);
      const revisionTo = Math.max(from, cursor - 1);
      steps.push(
        `- ${date.toISOString().slice(0, 10)}: حفظ ${surahLabel(surah.name_ar)} ${cursor}–${end} (${end - cursor + 1} آية) + مراجعة ${revisionFrom}–${revisionTo}`
      );
      planSteps.push({
        date: date.toISOString().slice(0, 10),
        from: cursor,
        to: end,
        revisionFrom,
        revisionTo,
        ayahs: end - cursor + 1,
      });
      cursor = end + 1;
      dayIndex += 1;
    }

    // One recall question built from the real Surah index around the target Surah.
    let quiz: GenUiNode | null = null;
    if (surah.number < 114) {
      const numbers = [surah.number - 1, surah.number, surah.number + 1, surah.number + 2].filter(
        (value) => value >= 1 && value <= 114
      );
      const rows = await ctx.db
        .prepare(`SELECT number, name_ar FROM quran_surahs WHERE number IN (${numbers.map(() => '?').join(',')})`)
        .bind(...numbers)
        .all<{ number: number; name_ar: string }>();
      const names = new Map(rows.results.map((row) => [row.number, surahLabel(row.name_ar)]));
      const options = numbers
        .filter((value) => value !== surah.number && names.has(value))
        .slice(0, 3)
        .map((value) => ({ number: value, name: names.get(value) ?? String(value), correct: value === surah.number + 1 }));
      if (options.length >= 2 && options.some((option) => option.correct)) {
        quiz = surahOrderQuizUi(
          { number: surah.number, name: surahLabel(surah.name_ar) },
          options,
          ctx.lang
        );
      }
    }

    return {
      summary: `${total} آية في ${days} يوم • ${perDay} آية/يوم`,
      forModel: [
        `### خطة حفظ سورة ${surahLabel(surah.name_ar)} (${from}–${to})`,
        `- إجمالي الآيات: ${total} — معدل ${perDay} آية يومياً — ${perWeek} أيام أسبوعياً — المدة المتوقعة ${days} يوم.`,
        ...steps,
        '- توصية: راجع المحفوظ الجديد كل ليلة قبل النوم، وخصص يوم الجمعة للمراجعة الكاملة.',
      ].join('\n'),
      preview: [
        { label: 'المدة', value: `${days} يوم` },
        { label: 'يومياً', value: `${perDay} آية` },
        { label: 'السورة', value: surahLabel(surah.name_ar) },
      ],
      ui: [
        ...memorizationPlanUi(
          {
            surah: surahLabel(surah.name_ar),
            from,
            to,
            perDay,
            perWeek,
            total,
            days,
            steps: planSteps,
          },
          ctx.lang
        ),
        studyCycleFlowUi(ctx.lang),
        ...(quiz ? [quiz] : []),
      ],
    };
  },
};

export const AGENT_TOOLS: AgentTool[] = [
  academyOverview,
  listStudents,
  studentReport,
  attendanceToday,
  financeSummary,
  classesOverview,
  surahInfo,
  ayahLookup,
  knowledgeSearch,
  memorizationPlan,
];

export function getTool(name: string): AgentTool | undefined {
  return AGENT_TOOLS.find((tool) => tool.name === name);
}

export function describeToolCall(tool: AgentTool, args: Record<string, unknown>, lang: AgentLang): string {
  const detail =
    str(args, 'student') ||
    str(args, 'surah_name') ||
    str(args, 'query') ||
    (num(args, 'surah_number') ? `سورة ${num(args, 'surah_number')}` : '');
  const base = lang === 'en' ? tool.titleEn : tool.titleAr;
  return detail ? `${base}: ${detail}` : base;
}
