import { useEffect, useState } from 'react';
import {
  Award,
  ChevronDown,
  ChevronUp,
  DollarSign,
  GraduationCap,
  Printer,
  Settings,
  Trophy,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { adminApi } from '../../services/admin.api';
import type { FinanceRecord, GradingRules, StudentRankRow } from '../../types';

type ReportGroupKey = 'finances' | 'students' | 'teachers' | 'top';
type PrintTarget =
  | null
  | 'finances_summary'
  | 'finances_income'
  | 'finances_expense'
  | 'students_attendance'
  | 'teachers_attendance'
  | 'top_students';

export function AdminReportsPage() {
  const { showToast } = useToast();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [mode, setMode] = useState<'all' | 'online' | 'offline'>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');

  const [openGroups, setOpenGroups] = useState<Record<ReportGroupKey, boolean>>({
    finances: true,
    students: true,
    teachers: true,
    top: true,
  });
  const [expandedLists, setExpandedLists] = useState<Record<string, boolean>>({});
  const [printingSection, setPrintingSection] = useState<PrintTarget>(null);

  const [students, setStudents] = useState<
    Array<
      StudentRankRow & {
        present_days?: number;
        absent_days?: number;
        attendance_rate?: number;
        last_recitation_date?: string | null;
      }
    >
  >([]);
  const [teachers, setTeachers] = useState<
    Array<{
      teacher_id: number;
      name: string;
      phone: string | null;
      role: string;
      present_days: number;
      absent_days: number;
      working_days: number;
      attendance_rate: number;
      recitations_logged: number;
      students_taught: number;
      last_active_date: string | null;
    }>
  >([]);
  const [financeReport, setFinanceReport] = useState<{
    from: string;
    to: string;
    total_income: number;
    total_expenses: number;
    net_balance: number;
    income_rows: FinanceRecord[];
    expense_rows: FinanceRecord[];
    daily_summary: Array<{ date: string; income: number; expense: number; net: number }>;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [rules, setRules] = useState<GradingRules | null>(null);
  const [savingRules, setSavingRules] = useState(false);

  useEffect(() => {
    adminApi.getGradingSettings().then((res) => setRules(res.rules)).catch(() => {});
  }, []);

  useEffect(() => {
    const onAfterPrint = () => setPrintingSection(null);
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      adminApi.getStudentReport({
        month,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        mode,
        studentId: selectedStudentId ? Number(selectedStudentId) : undefined,
      }),
      adminApi.getTeacherReport({
        month,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        teacherId: selectedTeacherId ? Number(selectedTeacherId) : undefined,
      }),
      adminApi.getFinanceReport({
        month,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      }),
    ])
      .then(([sRes, tRes, fRes]) => {
        setStudents(sRes.students);
        setTeachers(tRes.teachers);
        setFinanceReport(fRes.report);
      })
      .finally(() => setLoading(false));
  }, [month, fromDate, toDate, mode, selectedStudentId, selectedTeacherId]);

  const toggleGroup = (k: ReportGroupKey) =>
    setOpenGroups((prev) => ({ ...prev, [k]: !prev[k] }));

  const toggleExpand = (k: string) =>
    setExpandedLists((prev) => ({ ...prev, [k]: !prev[k] }));

  const printReport = (target: PrintTarget) => {
    setPrintingSection(target);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const sectionVisibility = (target: PrintTarget) =>
    printingSection && printingSection !== target ? 'no-print' : '';

  const sliceRows = <T,>(rows: T[], key: string) =>
    expandedLists[key] ? rows : rows.slice(0, 2);

  const ExpandControls = ({ total, listKey }: { total: number; listKey: string }) =>
    total > 2 ? (
      <div className="p-3 border-t border-slate-100 dark:border-slate-800 flex justify-center no-print">
        <Button size="sm" variant="secondary" onClick={() => toggleExpand(listKey)}>
          {expandedLists[listKey] ? (
            <>
              <ChevronUp className="w-4 h-4" />
              إخفاء
            </>
          ) : (
            <>
              <ChevronDown className="w-4 h-4" />
              عرض المزيد ({total - 2})
            </>
          )}
        </Button>
      </div>
    ) : null;

  const topThree = students.slice(0, 3);
  const periodLabel = fromDate || toDate ? `${fromDate || '...'} إلى ${toDate || '...'}` : month;
  const modeLabel = mode === 'all' ? 'شامل (أونلاين + أوفلاين)' : mode === 'online' ? 'أونلاين فقط' : 'أوفلاين فقط';

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Global Filters */}
        <Card className="p-5 space-y-4 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Trophy className="w-6 h-6 text-[#D97706]" />
                مركز التقارير المتكامل
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                التقارير المالية، تقارير الطلاب، تقارير المعلمين، وتقارير الأوائل مع فصل الأونلاين والأوفلاين وطباعة كل تقرير على حدة
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <Input label="الشهر" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            <Input label="من تاريخ" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            <Input label="إلى تاريخ" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            <Select
              label="نوع الدراسة"
              value={mode}
              onChange={(e) => setMode(e.target.value as 'all' | 'online' | 'offline')}
            >
              <option value="all">تقرير شامل (الكل)</option>
              <option value="online">طلاب الأونلاين فقط</option>
              <option value="offline">طلاب الأوفلاين فقط</option>
            </Select>
            <div className="flex items-end">
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                  setMode('all');
                  setSelectedStudentId('');
                  setSelectedTeacherId('');
                }}
              >
                إعادة ضبط الفلاتر
              </Button>
            </div>
          </div>
        </Card>

        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <>
            {/* 1. Financial Reports */}
            <Card className={`overflow-hidden ${printingSection && !printingSection.startsWith('finances') ? 'no-print' : ''}`}>
              <button
                type="button"
                onClick={() => toggleGroup('finances')}
                className="w-full p-4 bg-emerald-50/70 dark:bg-emerald-950/40 flex items-center justify-between text-right cursor-pointer no-print"
              >
                <span className="font-extrabold text-lg text-[#065F46] dark:text-emerald-400 flex items-center gap-2">
                  <DollarSign className="w-5 h-5" />
                  التقارير المالية (الإيرادات والمصروفات والملخص)
                </span>
                {openGroups.finances ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </button>

              {openGroups.finances && financeReport && (
                <div className="p-4 sm:p-5 space-y-5">
                  {/* Summary */}
                  <div className={`space-y-3 ${sectionVisibility('finances_summary')}`}>
                    <div className="print-only text-center border-b pb-3 mb-3">
                      <h2 className="text-xl font-extrabold">أكاديمية ألواح — الملخص المالي</h2>
                      <p className="text-xs text-slate-600">الفترة: {financeReport.from} إلى {financeReport.to}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-bold text-base">الملخص المالي ({financeReport.from} → {financeReport.to})</h3>
                      <Button size="sm" variant="gold" className="no-print" onClick={() => printReport('finances_summary')}>
                        <Printer className="w-4 h-4" />
                        طباعة الملخص المالي
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Card className="p-4 bg-emerald-50/60 dark:bg-emerald-950/30">
                        <div className="text-xs text-slate-500">إجمالي الإيرادات والواردات</div>
                        <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
                          {financeReport.total_income.toLocaleString()} ج.م
                        </div>
                      </Card>
                      <Card className="p-4 bg-red-50/60 dark:bg-red-950/30">
                        <div className="text-xs text-slate-500">إجمالي المصروفات والمدفوعات</div>
                        <div className="text-2xl font-extrabold text-red-600 dark:text-red-400">
                          {financeReport.total_expenses.toLocaleString()} ج.م
                        </div>
                      </Card>
                      <Card className="p-4 bg-amber-50/60 dark:bg-amber-950/30">
                        <div className="text-xs text-slate-500">الصافي</div>
                        <div className="text-2xl font-extrabold text-[#D97706]">
                          {financeReport.net_balance.toLocaleString()} ج.م
                        </div>
                      </Card>
                    </div>
                  </div>

                  {/* Income Table */}
                  <div className={`border rounded-xl overflow-hidden ${sectionVisibility('finances_income')}`}>
                    <div className="print-only text-center border-b pb-3 p-3">
                      <h2 className="text-xl font-extrabold">أكاديمية ألواح — تقرير الإيرادات والواردات</h2>
                      <p className="text-xs text-slate-600">الفترة: {financeReport.from} إلى {financeReport.to}</p>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
                      <span className="font-bold text-sm">تقرير الإيرادات والواردات ({financeReport.income_rows.length})</span>
                      <Button size="sm" variant="secondary" className="no-print" onClick={() => printReport('finances_income')}>
                        <Printer className="w-4 h-4" />
                        طباعة تقرير الإيرادات
                      </Button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-right">
                        <thead className="bg-slate-50 dark:bg-slate-800/40 text-xs">
                          <tr>
                            <th className="py-2 px-3">التاريخ</th>
                            <th className="py-2 px-3">البند</th>
                            <th className="py-2 px-3">الوصف</th>
                            <th className="py-2 px-3">المبلغ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {sliceRows(financeReport.income_rows, 'fin_inc').map((r) => (
                            <tr key={r.id}>
                              <td className="py-2 px-3 text-xs">{r.date}</td>
                              <td className="py-2 px-3 font-bold">{r.category}</td>
                              <td className="py-2 px-3 text-xs text-slate-500">{r.description || '—'}</td>
                              <td className="py-2 px-3 font-bold text-emerald-700">{r.amount.toLocaleString()} ج.م</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <ExpandControls total={financeReport.income_rows.length} listKey="fin_inc" />
                  </div>

                  {/* Expense Table */}
                  <div className={`border rounded-xl overflow-hidden ${sectionVisibility('finances_expense')}`}>
                    <div className="print-only text-center border-b pb-3 p-3">
                      <h2 className="text-xl font-extrabold">أكاديمية ألواح — تقرير المصروفات</h2>
                      <p className="text-xs text-slate-600">الفترة: {financeReport.from} إلى {financeReport.to}</p>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
                      <span className="font-bold text-sm">تقرير المصروفات ({financeReport.expense_rows.length})</span>
                      <Button size="sm" variant="secondary" className="no-print" onClick={() => printReport('finances_expense')}>
                        <Printer className="w-4 h-4" />
                        طباعة تقرير المصروفات
                      </Button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-right">
                        <thead className="bg-slate-50 dark:bg-slate-800/40 text-xs">
                          <tr>
                            <th className="py-2 px-3">التاريخ</th>
                            <th className="py-2 px-3">البند</th>
                            <th className="py-2 px-3">الوصف</th>
                            <th className="py-2 px-3">المبلغ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {sliceRows(financeReport.expense_rows, 'fin_exp').map((r) => (
                            <tr key={r.id}>
                              <td className="py-2 px-3 text-xs">{r.date}</td>
                              <td className="py-2 px-3 font-bold">{r.category}</td>
                              <td className="py-2 px-3 text-xs text-slate-500">{r.description || '—'}</td>
                              <td className="py-2 px-3 font-bold text-red-600">{r.amount.toLocaleString()} ج.م</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <ExpandControls total={financeReport.expense_rows.length} listKey="fin_exp" />
                  </div>
                </div>
              )}
            </Card>

            {/* 2. Student Reports */}
            <Card className={`overflow-hidden ${sectionVisibility('students_attendance')}`}>
              <button
                type="button"
                onClick={() => toggleGroup('students')}
                className="w-full p-4 bg-emerald-50/70 dark:bg-emerald-950/40 flex items-center justify-between text-right cursor-pointer no-print"
              >
                <span className="font-extrabold text-lg text-[#065F46] dark:text-emerald-400 flex items-center gap-2">
                  <GraduationCap className="w-5 h-5" />
                  تقارير الطلاب (الحضور والغياب والالتزام والتقدم — {modeLabel})
                </span>
                {openGroups.students ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </button>

              {openGroups.students && (
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="print-only text-center border-b pb-3 mb-3">
                    <h2 className="text-xl font-extrabold">أكاديمية ألواح — تقرير حضور وتقدم الطلاب</h2>
                    <p className="text-xs text-slate-600">الفترة: {periodLabel} • {modeLabel}</p>
                  </div>
                  <div className="flex flex-wrap items-end justify-between gap-3 no-print">
                    <div className="w-full sm:w-64">
                      <Select
                        label="اختيار طالب معين"
                        value={selectedStudentId}
                        onChange={(e) => setSelectedStudentId(e.target.value)}
                      >
                        <option value="">جميع الطلاب ({students.length})</option>
                        {students.map((st) => (
                          <option key={st.student_id} value={st.student_id}>
                            {st.name} ({st.student_code})
                          </option>
                        ))}
                      </Select>
                    </div>
                    <Button size="sm" variant="gold" onClick={() => printReport('students_attendance')}>
                      <Printer className="w-4 h-4" />
                      طباعة تقرير الطالب / الحضور
                    </Button>
                  </div>

                  <div className="overflow-x-auto border rounded-xl">
                    <table className="w-full text-sm text-right">
                      <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs">
                        <tr>
                          <th className="py-2.5 px-3">الطالب</th>
                          <th className="py-2.5 px-3">النوع</th>
                          <th className="py-2.5 px-3">اللوح الحالي</th>
                          <th className="py-2.5 px-3">أيام الحضور</th>
                          <th className="py-2.5 px-3">أيام الغياب</th>
                          <th className="py-2.5 px-3">نسبة الالتزام</th>
                          <th className="py-2.5 px-3">التقييم</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {sliceRows(students, 'stu_att').map((st) => (
                          <tr key={st.student_id}>
                            <td className="py-2.5 px-3 font-bold">
                              {st.name} <span className="text-[11px] font-mono text-slate-400">({st.student_code})</span>
                            </td>
                            <td className="py-2.5 px-3">
                              <Badge variant={st.attendance_mode === 'online' ? 'blue' : 'slate'}>
                                {st.attendance_mode === 'online' ? 'أونلاين' : 'أوفلاين'}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-xs">{st.current_surah_name ?? '—'}</td>
                            <td className="py-2.5 px-3 font-bold text-emerald-700">{st.present_days ?? 0}</td>
                            <td className="py-2.5 px-3 font-bold text-red-600">{st.absent_days ?? 0}</td>
                            <td className="py-2.5 px-3 font-bold">{st.attendance_rate ?? 0}%</td>
                            <td className="py-2.5 px-3">
                              <Badge variant={st.average_score >= 85 ? 'emerald' : st.average_score >= 62 ? 'gold' : 'red'}>
                                {st.average_score}%
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <ExpandControls total={students.length} listKey="stu_att" />
                  </div>
                </div>
              )}
            </Card>

            {/* 3. Teacher Reports */}
            <Card className={`overflow-hidden ${sectionVisibility('teachers_attendance')}`}>
              <button
                type="button"
                onClick={() => toggleGroup('teachers')}
                className="w-full p-4 bg-emerald-50/70 dark:bg-emerald-950/40 flex items-center justify-between text-right cursor-pointer no-print"
              >
                <span className="font-extrabold text-lg text-[#065F46] dark:text-emerald-400 flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  تقارير المعلمين والمعلمات
                </span>
                {openGroups.teachers ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </button>

              {openGroups.teachers && (
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="print-only text-center border-b pb-3 mb-3">
                    <h2 className="text-xl font-extrabold">أكاديمية ألواح — تقرير المعلمين والمعلمات</h2>
                    <p className="text-xs text-slate-600">الفترة: {periodLabel}</p>
                  </div>
                  <div className="flex flex-wrap items-end justify-between gap-3 no-print">
                    <div className="w-full sm:w-64">
                      <Select
                        label="اختيار معلم معين"
                        value={selectedTeacherId}
                        onChange={(e) => setSelectedTeacherId(e.target.value)}
                      >
                        <option value="">جميع المعلمين ({teachers.length})</option>
                        {teachers.map((t) => (
                          <option key={t.teacher_id} value={t.teacher_id}>
                            {t.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <Button size="sm" variant="gold" onClick={() => printReport('teachers_attendance')}>
                      <Printer className="w-4 h-4" />
                      طباعة تقرير المعلم
                    </Button>
                  </div>

                  <div className="overflow-x-auto border rounded-xl">
                    <table className="w-full text-sm text-right">
                      <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs">
                        <tr>
                          <th className="py-2.5 px-3">المعلم / المعلمة</th>
                          <th className="py-2.5 px-3">أيام الحضور</th>
                          <th className="py-2.5 px-3">أيام الغياب</th>
                          <th className="py-2.5 px-3">نسبة الالتزام</th>
                          <th className="py-2.5 px-3">تسميعات مسجلة</th>
                          <th className="py-2.5 px-3">عدد الطلاب</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {sliceRows(teachers, 'tch_att').map((t) => (
                          <tr key={t.teacher_id}>
                            <td className="py-2.5 px-3 font-bold">{t.name}</td>
                            <td className="py-2.5 px-3 font-bold text-emerald-700">{t.present_days}</td>
                            <td className="py-2.5 px-3 font-bold text-red-600">{t.absent_days}</td>
                            <td className="py-2.5 px-3">
                              <Badge variant={t.attendance_rate >= 80 ? 'emerald' : 'gold'}>{t.attendance_rate}%</Badge>
                            </td>
                            <td className="py-2.5 px-3">{t.recitations_logged}</td>
                            <td className="py-2.5 px-3">{t.students_taught}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <ExpandControls total={teachers.length} listKey="tch_att" />
                  </div>
                </div>
              )}
            </Card>

            {/* 4. Top Students Reports */}
            <Card className={`overflow-hidden ${sectionVisibility('top_students')}`}>
              <button
                type="button"
                onClick={() => toggleGroup('top')}
                className="w-full p-4 bg-amber-50/80 dark:bg-amber-950/30 flex items-center justify-between text-right cursor-pointer no-print"
              >
                <span className="font-extrabold text-lg text-[#D97706] flex items-center gap-2">
                  <Award className="w-5 h-5" />
                  تقارير الأوائل ({modeLabel})
                </span>
                {openGroups.top ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </button>

              {openGroups.top && (
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="print-only text-center border-b pb-3 mb-3">
                    <h2 className="text-xl font-extrabold">أكاديمية ألواح — تقرير ترتيب الأوائل</h2>
                    <p className="text-xs text-slate-600">الفترة: {periodLabel} • {modeLabel}</p>
                  </div>
                  <div className="flex justify-end no-print">
                    <Button size="sm" variant="gold" onClick={() => printReport('top_students')}>
                      <Printer className="w-4 h-4" />
                      طباعة تقرير الأوائل
                    </Button>
                  </div>

                  {topThree.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {topThree.map((st, idx) => (
                        <Card key={st.student_id} className="p-4">
                          <Badge variant={idx === 0 ? 'gold' : 'emerald'}>
                            {idx === 0 ? 'الأول 🥇' : idx === 1 ? 'الثاني 🥈' : 'الثالث 🥉'}
                          </Badge>
                          <div className="font-extrabold mt-2">{st.name}</div>
                          <div className="text-xs text-slate-500">{st.student_code} • {st.attendance_mode === 'online' ? 'أونلاين' : 'أوفلاين'}</div>
                          <div className="mt-2 text-xs font-bold text-[#065F46]">
                            المعدل: {st.average_score}% • النقاط: {st.total_points}
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}

                  <div className="overflow-x-auto border rounded-xl">
                    <table className="w-full text-sm text-right">
                      <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs">
                        <tr>
                          <th className="py-2.5 px-3">الترتيب</th>
                          <th className="py-2.5 px-3">الكود</th>
                          <th className="py-2.5 px-3">الاسم</th>
                          <th className="py-2.5 px-3">النوع</th>
                          <th className="py-2.5 px-3">المعدل</th>
                          <th className="py-2.5 px-3">النقاط</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {sliceRows(students, 'top_rank').map((st) => (
                          <tr key={st.student_id}>
                            <td className="py-2.5 px-3 font-extrabold">#{st.rank}</td>
                            <td className="py-2.5 px-3 font-mono text-xs">{st.student_code}</td>
                            <td className="py-2.5 px-3 font-bold">{st.name}</td>
                            <td className="py-2.5 px-3 text-xs">{st.attendance_mode === 'online' ? 'أونلاين' : 'أوفلاين'}</td>
                            <td className="py-2.5 px-3 font-bold">{st.average_score}%</td>
                            <td className="py-2.5 px-3 font-extrabold text-[#065F46]">{st.total_points}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <ExpandControls total={students.length} listKey="top_rank" />
                  </div>
                </div>
              )}
            </Card>
          </>
        )}

        {rules && (
          <Card className="p-5 space-y-4 no-print">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#065F46]" />
                <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                  إعدادات أوزان الأخطاء وقواعد التقييم المقترح
                </h2>
              </div>
              <Button
                size="sm"
                disabled={savingRules}
                onClick={async () => {
                  setSavingRules(true);
                  try {
                    const res = await adminApi.updateGradingSettings(rules);
                    setRules(res.rules);
                    showToast('تم حفظ قواعد التقييم بنجاح');
                  } catch {
                    showToast('تعذر حفظ القواعد', 'error');
                  } finally {
                    setSavingRules(false);
                  }
                }}
              >
                {savingRules ? 'جاري الحفظ...' : 'حفظ القواعد'}
              </Button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Input
                label="وزن خطأ الحفظ"
                type="number"
                step="0.25"
                value={rules.hifz_weight}
                onChange={(e) => setRules({ ...rules, hifz_weight: Number(e.target.value) })}
              />
              <Input
                label="وزن خطأ التجويد"
                type="number"
                step="0.25"
                value={rules.tajweed_weight}
                onChange={(e) => setRules({ ...rules, tajweed_weight: Number(e.target.value) })}
              />
              <Input
                label="وزن خطأ التشكيل"
                type="number"
                step="0.25"
                value={rules.tashkeel_weight}
                onChange={(e) => setRules({ ...rules, tashkeel_weight: Number(e.target.value) })}
              />
              <Input
                label="الحد الأدنى للممتاز %"
                type="number"
                value={rules.min_excellent}
                onChange={(e) => setRules({ ...rules, min_excellent: Number(e.target.value) })}
              />
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
