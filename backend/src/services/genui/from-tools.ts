import { ui, type GenUiNode } from './blocks';

/**
 * Deterministic tool → UI mapping.
 *
 * Every value here comes from a D1 row returned by the tool, so the agent can
 * never invent a number inside a chart or a table. The LLM only writes prose.
 */

type Lang = 'ar' | 'en';

function t(lang: Lang, ar: string, en: string): string {
  return lang === 'en' ? en : ar;
}

function money(value: number, lang: Lang): string {
  const rounded = Math.round(value).toLocaleString('en-US');
  return lang === 'en' ? `EGP ${rounded}` : `${rounded} ج.م`;
}

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 100);
}

export interface AcademyOverviewData {
  activeStudents: number;
  totalStudents: number;
  classes: number;
  teachers: number;
  todayRecitations: number;
  incomeMonth: number;
  expenseMonth: number;
}

export function academyOverviewUi(data: AcademyOverviewData, lang: Lang): GenUiNode[] {
  const net = data.incomeMonth - data.expenseMonth;
  return [
    ui.kpi([
      {
        label: t(lang, 'طلاب نشطون', 'Active students'),
        value: String(data.activeStudents),
        hint: t(lang, `من إجمالي ${data.totalStudents}`, `of ${data.totalStudents} total`),
        tone: 'emerald',
      },
      { label: t(lang, 'الحلقات', 'Circles'), value: String(data.classes), tone: 'sky' },
      { label: t(lang, 'المعلمون', 'Teachers'), value: String(data.teachers), tone: 'slate' },
      {
        label: t(lang, 'تسميع اليوم', 'Recitations today'),
        value: String(data.todayRecitations),
        tone: data.todayRecitations > 0 ? 'emerald' : 'amber',
      },
    ]),
    ui.bar(
      [
        { label: t(lang, 'إيرادات الشهر', 'Income'), value: Math.round(data.incomeMonth), tone: 'emerald' },
        { label: t(lang, 'مصروفات الشهر', 'Expenses'), value: Math.round(data.expenseMonth), tone: 'rose' },
        { label: t(lang, 'الصافي', 'Net'), value: Math.round(net), tone: net >= 0 ? 'sky' : 'amber' },
      ],
      { title: t(lang, 'ميزانية الشهر الحالي', 'Current month budget'), unit: t(lang, 'ج.م', 'EGP') }
    ),
    ui.actions([
      { label: t(lang, 'تقرير الحضور اليوم', 'Attendance today'), prompt: t(lang, 'من حضر اليوم؟', 'Who attended today?') },
      { label: t(lang, 'مراجعة المالية', 'Review finances'), prompt: t(lang, 'راجع مالية الشهر', 'Review this month finances') },
      { label: t(lang, 'قائمة الطلاب', 'Students list'), prompt: t(lang, 'اعرض قائمة الطلاب', 'List students') },
    ]),
  ];
}

export interface AttendanceData {
  date: string;
  present: number;
  absent: string[];
  total: number;
}

export function attendanceUi(data: AttendanceData, lang: Lang): GenUiNode[] {
  const nodes: GenUiNode[] = [
    ui.kpi([
      { label: t(lang, 'حاضر', 'Present'), value: String(data.present), tone: 'emerald' },
      { label: t(lang, 'غائب', 'Absent'), value: String(data.absent.length), tone: data.absent.length ? 'rose' : 'slate' },
      {
        label: t(lang, 'نسبة الحضور', 'Attendance rate'),
        value: `${pct(data.present, data.total)}%`,
        hint: t(lang, `من ${data.total} طالب`, `of ${data.total} students`),
        tone: 'sky',
      },
    ]),
    ui.donut(
      [
        { label: t(lang, 'حاضر', 'Present'), value: data.present, tone: 'emerald' },
        { label: t(lang, 'غائب', 'Absent'), value: data.absent.length, tone: 'rose' },
      ],
      { title: t(lang, `حضور ${data.date}`, `Attendance ${data.date}`), center: `${pct(data.present, data.total)}%` }
    ),
  ];

  if (data.absent.length) {
    nodes.push(
      ui.table(
        [{ key: 'name', label: t(lang, 'الغائبون', 'Absent students'), type: 'text' }],
        data.absent.map((name) => ({ name })),
        { title: t(lang, 'قائمة الغياب', 'Absentee list'), searchable: true, sortable: true, exportable: true, pageSize: 8 }
      )
    );
  }

  nodes.push(
    ui.actions([
      {
        label: t(lang, 'تقرير بالغائبين للمعلمين', 'Absentee report for teachers'),
        prompt: t(lang, 'اعمل تقرير بالغائبين وأرسله للمعلمين', 'Build an absentee report for teachers'),
      },
      { label: t(lang, 'لوحة الأكاديمية', 'Academy overview'), prompt: t(lang, 'اعرض لوحة الأكاديمية', 'Show academy overview') },
    ])
  );
  return nodes;
}

export interface FinanceData {
  month: string;
  income: number;
  expense: number;
  latest: Array<{ date: string; type: string; category: string; amount: number }>;
}

export function financeUi(data: FinanceData, lang: Lang): GenUiNode[] {
  const net = data.income - data.expense;
  return [
    ui.kpi([
      { label: t(lang, 'إيرادات', 'Income'), value: money(data.income, lang), tone: 'emerald' },
      { label: t(lang, 'مصروفات', 'Expenses'), value: money(data.expense, lang), tone: 'rose' },
      {
        label: t(lang, 'الصافي', 'Net'),
        value: money(net, lang),
        tone: net >= 0 ? 'sky' : 'amber',
        hint: net >= 0 ? t(lang, 'فائض', 'Surplus') : t(lang, 'عجز', 'Deficit'),
      },
    ]),
    ui.bar(
      [
        { label: t(lang, 'إيرادات', 'Income'), value: Math.round(data.income), tone: 'emerald' },
        { label: t(lang, 'مصروفات', 'Expenses'), value: Math.round(data.expense), tone: 'rose' },
      ],
      { title: t(lang, `حركة شهر ${data.month}`, `Cash flow ${data.month}`), unit: t(lang, 'ج.م', 'EGP') }
    ),
    ui.table(
      [
        { key: 'date', label: t(lang, 'التاريخ', 'Date'), type: 'text' },
        { key: 'type', label: t(lang, 'النوع', 'Type'), type: 'badge' },
        { key: 'category', label: t(lang, 'البند', 'Category'), type: 'text' },
        { key: 'amount', label: t(lang, 'المبلغ', 'Amount'), type: 'number', align: 'end' },
      ],
      data.latest.map((row) => ({
        date: row.date,
        type: row.type === 'income' ? t(lang, 'إيراد', 'Income') : t(lang, 'مصروف', 'Expense'),
        category: row.category,
        amount: Math.round(row.amount),
      })),
      {
        title: t(lang, 'آخر الحركات', 'Latest transactions'),
        sortable: true,
        searchable: true,
        exportable: true,
        pageSize: 5,
      }
    ),
    ui.actions([
      {
        label: t(lang, 'ملاحظة عن أكبر بند مصروف', 'Note on the biggest expense'),
        prompt: t(lang, 'اكتب ملاحظة إدارية عن أكبر بند مصروف', 'Draft a note about the biggest expense line'),
      },
    ]),
  ];
}

export interface StudentRow {
  code: string;
  name: string;
  className: string | null;
  surah: string | null;
  branch: string;
}

export function studentsTableUi(rows: StudentRow[], lang: Lang): GenUiNode[] {
  return [
    ui.table(
      [
        { key: 'name', label: t(lang, 'الطالب', 'Student'), type: 'text' },
        { key: 'code', label: t(lang, 'الكود', 'Code'), type: 'text' },
        { key: 'className', label: t(lang, 'الحلقة', 'Circle'), type: 'text' },
        { key: 'surah', label: t(lang, 'يحفظ', 'Memorising'), type: 'badge' },
        { key: 'branch', label: t(lang, 'الفرع', 'Branch'), type: 'text' },
      ],
      rows.map((row) => ({
        name: row.name,
        code: row.code,
        className: row.className ?? '—',
        surah: row.surah ?? '—',
        branch: row.branch,
      })),
      {
        title: t(lang, `${rows.length} طالب`, `${rows.length} students`),
        searchable: true,
        sortable: true,
        exportable: true,
        pageSize: 10,
      }
    ),
    ui.actions([
      {
        label: t(lang, 'تقرير طالب', 'Student report'),
        prompt: t(lang, 'اعمل تقرير عن الطالب ', 'Build a report for student '),
      },
      { label: t(lang, 'تحليل الحضور', 'Attendance analysis'), prompt: t(lang, 'من حضر اليوم؟', 'Who attended today?') },
    ]),
  ];
}

export interface StudentReportData {
  name: string;
  code: string;
  className: string | null;
  teacherName: string | null;
  branch: string;
  attendanceMode: string;
  feeLabel: string;
  paidThisMonth: number;
  surah: string | null;
  exams: { total: number; passed: number; avgScore: number };
  attendanceDays: number;
  recitations: Array<{ date: string; lawh: string; madi: string | null }>;
}

export function studentReportUi(data: StudentReportData, lang: Lang): GenUiNode[] {
  const nodes: GenUiNode[] = [
    ui.heading(t(lang, `تقرير الطالب: ${data.name}`, `Student report: ${data.name}`)),
    ui.kv([
      { label: t(lang, 'الكود', 'Code'), value: data.code },
      { label: t(lang, 'الحلقة', 'Circle'), value: data.className ?? '—' },
      { label: t(lang, 'المعلم', 'Teacher'), value: data.teacherName ?? '—' },
      { label: t(lang, 'الفرع', 'Branch'), value: data.branch },
      {
        label: t(lang, 'نظام الحضور', 'Attendance mode'),
        value: data.attendanceMode === 'online' ? t(lang, 'أونلاين', 'Online') : t(lang, 'بالمقر', 'On-site'),
      },
      { label: t(lang, 'السورة الحالية', 'Current surah'), value: data.surah ?? '—' },
      { label: t(lang, 'الرسوم', 'Fee'), value: data.feeLabel },
      { label: t(lang, 'المدفوع هذا الشهر', 'Paid this month'), value: money(data.paidThisMonth, lang) },
    ]),
    ui.progress([
      {
        label: t(lang, 'متوسط الاختبارات', 'Exam average'),
        value: Math.round(data.exams.avgScore),
        max: 100,
        hint: `${Math.round(data.exams.avgScore)}%`,
      },
      {
        label: t(lang, 'الاختبارات الناجحة', 'Passed exams'),
        value: data.exams.passed,
        max: Math.max(data.exams.total, 1),
        hint: `${data.exams.passed}/${data.exams.total}`,
      },
      {
        label: t(lang, 'الحضور آخر 30 يوماً', 'Attendance (30 days)'),
        value: data.attendanceDays,
        max: 30,
        hint: `${data.attendanceDays}/30`,
      },
    ]),
  ];

  if (data.recitations.length) {
    nodes.push(
      ui.timeline(
        data.recitations.map((row) => ({
          title:
            t(lang, `اللوح: ${row.lawh}`, `Lawh: ${row.lawh}`) +
            (row.madi ? t(lang, ` • الماضي: ${row.madi}`, ` • Revision: ${row.madi}`) : ''),
          date: row.date,
          status: 'done' as const,
        }))
      )
    );
  } else {
    nodes.push(
      ui.callout(t(lang, 'لا توجد تسميعات مسجّلة لهذا الطالب بعد.', 'No recitations recorded for this student yet.'), {
        tone: 'amber',
      })
    );
  }

  nodes.push(
    ui.actions([
      {
        label: t(lang, 'خطة مراجعة لهذا الطالب', 'Revision plan for this student'),
        prompt: t(lang, `اعمل خطة مراجعة للطالب ${data.name}`, `Build a revision plan for ${data.name}`),
      },
      {
        label: t(lang, 'خطة حفظ جديدة', 'New memorisation plan'),
        prompt: t(lang, 'اعمل خطة حفظ 30 يوماً', 'Build a 30-day memorisation plan'),
      },
    ])
  );
  return nodes;
}

export interface ClassRow {
  name: string;
  teacher: string | null;
  schedule: string;
  students: number;
}

export function classesTableUi(rows: ClassRow[], lang: Lang): GenUiNode[] {
  const total = rows.reduce((sum, row) => sum + row.students, 0);
  return [
    ui.kpi([
      { label: t(lang, 'الحلقات', 'Circles'), value: String(rows.length), tone: 'sky' },
      { label: t(lang, 'إجمالي الطلاب', 'Total students'), value: String(total), tone: 'emerald' },
      {
        label: t(lang, 'متوسط الحلقة', 'Average per circle'),
        value: String(rows.length ? Math.round(total / rows.length) : 0),
        tone: 'slate',
      },
    ]),
    ui.bar(
      rows.slice(0, 8).map((row) => ({ label: row.name, value: row.students, tone: 'emerald' as const })),
      { title: t(lang, 'توزيع الطلاب على الحلقات', 'Students per circle'), unit: t(lang, 'طالب', 'students') }
    ),
    ui.table(
      [
        { key: 'name', label: t(lang, 'الحلقة', 'Circle'), type: 'text' },
        { key: 'teacher', label: t(lang, 'المعلم', 'Teacher'), type: 'text' },
        { key: 'schedule', label: t(lang, 'الموعد', 'Schedule'), type: 'text' },
        { key: 'students', label: t(lang, 'الطلاب', 'Students'), type: 'number', align: 'end' },
      ],
      rows.map((row) => ({ name: row.name, teacher: row.teacher ?? '—', schedule: row.schedule, students: row.students })),
      { searchable: true, sortable: true, exportable: true, pageSize: 8 }
    ),
  ];
}

export interface PlanStep {
  date: string;
  from: number;
  to: number;
  revisionFrom: number;
  revisionTo: number;
  ayahs: number;
}

export interface PlanData {
  surah: string;
  from: number;
  to: number;
  perDay: number;
  perWeek: number;
  total: number;
  days: number;
  steps: PlanStep[];
}

export function memorizationPlanUi(data: PlanData, lang: Lang): GenUiNode[] {
  return [
    ui.kpi([
      { label: t(lang, 'السورة', 'Surah'), value: data.surah, tone: 'emerald' },
      { label: t(lang, 'إجمالي الآيات', 'Total verses'), value: String(data.total), tone: 'sky' },
      { label: t(lang, 'معدل يومي', 'Per day'), value: `${data.perDay}`, hint: t(lang, 'آية', 'verses'), tone: 'slate' },
      { label: t(lang, 'المدة', 'Duration'), value: `${data.days}`, hint: t(lang, 'يوم', 'days'), tone: 'amber' },
    ]),
    ui.table(
      [
        { key: 'date', label: t(lang, 'التاريخ', 'Date'), type: 'text' },
        { key: 'portion', label: t(lang, 'الحفظ الجديد', 'New portion'), type: 'text' },
        { key: 'revision', label: t(lang, 'المراجعة', 'Revision'), type: 'text' },
        { key: 'ayahs', label: t(lang, 'الآيات', 'Verses'), type: 'number', align: 'end' },
      ],
      data.steps.map((step) => ({
        date: step.date,
        portion: `${data.surah} ${step.from}–${step.to}`,
        revision: step.revisionTo >= step.revisionFrom ? `${step.revisionFrom}–${step.revisionTo}` : '—',
        ayahs: step.ayahs,
      })),
      {
        title: t(lang, 'الجدول اليومي', 'Daily schedule'),
        searchable: true,
        sortable: true,
        exportable: true,
        pageSize: 10,
      }
    ),
    ui.checklist(
      `plan-${data.surah}-${data.from}`,
      data.steps.slice(0, 8).map((step) => ({
        id: step.date,
        label: t(
          lang,
          `${step.date} — حفظ ${step.from}–${step.to} (${step.ayahs} آية)`,
          `${step.date} — memorise ${step.from}–${step.to} (${step.ayahs} verses)`
        ),
        done: false,
      })),
      t(lang, 'تتبّع إنجاز الخطة', 'Track your progress')
    ),
    ui.actions([
      {
        label: t(lang, 'حوّلها لجدول أسبوعي', 'Turn into a weekly schedule'),
        prompt: t(lang, 'حوّل الخطة إلى جدول أسبوعي للمعلم', 'Turn the plan into a weekly teacher schedule'),
      },
      {
        label: t(lang, 'خطة أسرع (10 آيات/يوم)', 'Faster plan (10/day)'),
        prompt: t(
          lang,
          `اعمل خطة حفظ لسورة ${data.surah} بمعدل 10 آيات يومياً`,
          `Plan ${data.surah} at 10 verses per day`
        ),
      },
    ]),
  ];
}

export interface AyahRow {
  numberInSurah: number;
  text: string;
}

export function ayahCarouselUi(surah: string, verses: AyahRow[], lang: Lang): GenUiNode[] {
  if (verses.length === 0) return [];
  return [
    ui.carousel(
      verses.map((verse) => ({
        title: surah,
        text: `﴿${verse.text}﴾`,
        badge: String(verse.numberInSurah),
        tone: 'emerald' as const,
      })),
      t(lang, `آيات سورة ${surah}`, `${surah} verses`)
    ),
    ui.actions([
      {
        label: t(lang, 'خطة حفظ لهذه الآيات', 'Memorisation plan for these verses'),
        prompt: t(
          lang,
          `اعمل خطة حفظ لسورة ${surah} من الآية ${verses[0]?.numberInSurah ?? 1} إلى ${verses[verses.length - 1]?.numberInSurah ?? 1}`,
          `Build a memorisation plan for ${surah} verses ${verses[0]?.numberInSurah ?? 1}-${verses[verses.length - 1]?.numberInSurah ?? 1}`
        ),
      },
      {
        label: t(lang, 'اسمع التفسير', 'Tafsir of these verses'),
        prompt: t(lang, `ما تفسير سورة ${surah} من ${verses[0]?.numberInSurah ?? 1} إلى ${verses[verses.length - 1]?.numberInSurah ?? 1}؟`, `Tafsir of ${surah} verses ${verses[0]?.numberInSurah ?? 1}-${verses[verses.length - 1]?.numberInSurah ?? 1}`),
      },
    ]),
  ];
}

export interface KnowledgeRow {
  entry_type: string;
  title: string;
  content: string;
}

export function knowledgeFlashcardsUi(entries: KnowledgeRow[], lang: Lang): GenUiNode[] {
  const cards = entries
    .filter((entry) => entry.title.trim() && entry.content.trim())
    .slice(0, 8)
    .map((entry) => ({
      front: entry.title,
      back: entry.content.slice(0, 320),
    }));
  if (cards.length === 0) return [];
  return [
    ui.flashcards('library-review', cards, t(lang, 'بطاقات مراجعة من المكتبة', 'Review cards from the library')),
    ui.callout(
      t(lang, 'اقلب البطاقة للاطلاع على النص المعتمد، ثم اسأل عن أي مادة لتفصيلها.', 'Flip a card to read the approved text, then ask about any entry to expand it.'),
      { tone: 'sky' }
    ),
  ];
}

export function studyCycleFlowUi(lang: Lang): GenUiNode {
  return ui.flow(
    [
      {
        title: t(lang, 'حفظ جديد', 'New memorisation'),
        text: t(lang, 'الجزء الجديد من الآيات في الحلقة', 'The new portion recited in class'),
        tone: 'emerald',
      },
      {
        title: t(lang, 'مراجعة قريبة', 'Near revision'),
        text: t(lang, 'آيات اليوم السابق قبل الجديد', 'Yesterday’s portion before the new one'),
        tone: 'sky',
      },
      {
        title: t(lang, 'مراجعة بعيدة', 'Far revision'),
        text: t(lang, 'جزء من المحفوظ القديم يوميًا', 'A daily slice of older memorisation'),
        tone: 'amber',
      },
      {
        title: t(lang, 'تثبيت وتسميع', 'Consolidation'),
        text: t(lang, 'تسميع للمعلم وتوثيق النتيجة', 'Recite to the teacher and log the result'),
        tone: 'slate',
      },
    ],
    { title: t(lang, 'دورة الحفظ اليومية', 'Daily memorisation cycle'), direction: 'vertical' }
  );
}

export function surahOrderQuizUi(
  current: { number: number; name: string },
  options: Array<{ number: number; name: string; correct: boolean }>,
  lang: Lang
): GenUiNode {
  return ui.quiz({
    id: `surah-order-${current.number}`,
    question: t(lang, `ما السورة التي تلي سورة ${current.name} في المصحف؟`, `Which Surah follows ${current.name} in the Mushaf?`),
    options: options.map((option) => ({
      id: String(option.number),
      label: `${option.number}. ${option.name}`,
      correct: option.correct,
    })),
    explanation: t(
      lang,
      'ترتيب السور في المصحف توقيفي، ويُستحسن مراجعته مع خريطة الجزء الذي تحفظه.',
      'Surah order in the Mushaf is fixed; revise it alongside the Juz you are memorising.'
    ),
  });
}
