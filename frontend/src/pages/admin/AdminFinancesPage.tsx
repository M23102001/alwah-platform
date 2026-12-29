import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, DollarSign, Plus, Printer, Trash2, Users, Wallet } from 'lucide-react';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { adminApi } from '../../services/admin.api';
import { treasuryApi, type TreasurySummary } from '../../services/treasury.api';
import type { FinanceRecord } from '../../types';

export function AdminFinancesPage({ section = 'collections' }: { section?: 'collections' | 'expenses' }) {
  const isExpensesView = section === 'expenses';
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [branchFilter, setBranchFilter] = useState<'all' | 'المنشأة الجديدة' | 'تاج العجم'>(
    isAdmin ? 'all' : (user?.branch ?? 'المنشأة الجديدة')
  );
  const [entryBranch, setEntryBranch] = useState<'المنشأة الجديدة' | 'تاج العجم'>(
    user?.branch ?? 'المنشأة الجديدة'
  );
  const [summary, setSummary] = useState<TreasurySummary | null>(null);
  const [records, setRecords] = useState<FinanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Quick Collection (Student Payment vs Donation)
  const [collectMode, setCollectMode] = useState<'student' | 'donation'>('student');
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [feeKind, setFeeKind] = useState<'monthly' | 'revision' | 'other'>('monthly');
  const [collectAmount, setCollectAmount] = useState('');
  const [collectNotes, setCollectNotes] = useState('');
  const [donorName, setDonorName] = useState('');
  const [collecting, setCollecting] = useState(false);

  // Admin manual expense / income
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState('مصروفات تشغيل');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Compact list toggles (show first 2 items by default)
  const [showAllUnpaid, setShowAllUnpaid] = useState(false);
  const [showAllPaid, setShowAllPaid] = useState(false);
  const [showAllExpenses, setShowAllExpenses] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([
      treasuryApi.getSummary(month, isAdmin ? branchFilter : undefined),
      isAdmin ? adminApi.listFinances({ month }) : Promise.resolve({ finances: [] }),
    ])
      .then(([tRes, fRes]) => {
        setSummary(tRes.summary);
        setRecords(fRes.finances);
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'تعذر تحميل بيانات الخزنة', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [month, branchFilter]);

  const allStudents = summary
    ? [
        ...summary.unpaid_students.map((s) => ({ ...s, isPaid: false })),
        ...summary.paid_students.map((s) => ({ ...s, attendance_mode: 'offline' as const, remaining: 0, isPaid: true })),
      ]
    : [];

  const filteredStudents = allStudents.filter((s) => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return true;
    return s.name.toLowerCase().includes(q) || s.student_code.toLowerCase().includes(q);
  });

  const selectedStudentObj = allStudents.find((s) => String(s.student_id) === selectedStudentId);

  const handleCollectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCollecting(true);
    try {
      if (collectMode === 'donation') {
        await treasuryApi.recordDonation({
          donor_name: donorName,
          amount: Number(collectAmount),
          notes: collectNotes,
          branch: isAdmin ? (branchFilter === 'all' ? entryBranch : branchFilter) : user?.branch,
        });
        showToast('تم تسجيل التبرع وإضافته لصافي الخزنة');
        setDonorName('');
      } else {
        if (!selectedStudentId) {
          showToast('اختر اسم الطالب أولاً', 'error');
          setCollecting(false);
          return;
        }
        await treasuryApi.recordPayment({
          student_id: Number(selectedStudentId),
          month,
          fee_kind: feeKind,
          amount: Number(collectAmount),
          notes: collectNotes,
        });
        showToast('تم تحصيل المبلغ وتسجيله في الخزنة');
      }
      setCollectAmount('');
      setCollectNotes('');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تسجيل التحصيل', 'error');
    } finally {
      setCollecting(false);
    }
  };

  const handleCreateFinance = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createFinance({
        type,
        category,
        amount: Number(amount),
        description: description || undefined,
        date,
      });
      showToast('تم تسجيل الحركة المالية');
      setAmount('');
      setDescription('');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر التسجيل', 'error');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 no-print">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="w-7 h-7 text-[#065F46] dark:text-emerald-400" />
              {isExpensesView ? 'المصروفات والحركات العامة' : 'الإيرادات والتحصيل والمستحقات'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {isExpensesView
                ? 'تسجيل ومتابعة المصروفات التشغيلية والرواتب والسلف بشكل منفصل عن الإيرادات'
                : 'الإيرادات المستحقة على الطلاب خلال الشهر، دفع الإيراد، ومتابعة الطلاب الذين دفعوا والذين لم يدفعوا'}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            {isAdmin && (
              <Select
                label="الفرع"
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value as 'all' | 'المنشأة الجديدة' | 'تاج العجم')}
              >
                <option value="all">كل الفروع (منفصلة)</option>
                <option value="المنشأة الجديدة">فرع المنشأة الجديدة</option>
                <option value="تاج العجم">فرع تاج العجم</option>
              </Select>
            )}
            <Input label="الشهر" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            <Button variant="gold" onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              طباعة التقرير
            </Button>
          </div>
        </div>

        {loading || !summary ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          <>
            {/* Top Treasury & Expected Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-5 bg-[#065F46] text-white border-none">
                <div className="text-xs text-emerald-100">صافي الخزنة الفعلي</div>
                <div className="text-3xl font-extrabold text-amber-300 mt-1">
                  {summary.net_safe.toLocaleString()} ج.م
                </div>
                <div className="text-[11px] text-emerald-200 mt-1">
                  بعد خصم المصروفات والرواتب والسلف
                </div>
              </Card>
              <Card className="p-5">
                <div className="text-xs text-slate-500">
                  الإيرادات المستحقة على الطلاب ({summary.paid_count + summary.unpaid_count} طالب)
                </div>
                <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                  {summary.expected_tuition.toLocaleString()} ج.م
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  حُصّل: {summary.collected_tuition.toLocaleString()} • متبقي: {summary.remaining_tuition.toLocaleString()}
                </div>
              </Card>
              <Card className="p-5">
                <div className="text-xs text-slate-500">تحصيل حصص المراجعة</div>
                <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1">
                  {summary.revision_collected.toLocaleString()} ج.م
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  إجمالي الواردات: {summary.total_income.toLocaleString()} ج.م
                </div>
              </Card>
              <Card className="p-5">
                <div className="text-xs text-slate-500">المصروفات + الرواتب + السُلف</div>
                <div className="text-2xl font-extrabold text-red-600 mt-1">
                  {(summary.total_expenses + summary.paid_salaries + summary.open_advances).toLocaleString()} ج.م
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  المفروض يخرج رواتب: {summary.expected_salaries.toLocaleString()} ج.م
                </div>
              </Card>
            </div>

            {/* Per-Branch Separated Treasury Cards when viewing all branches */}
            {isAdmin && branchFilter === 'all' && summary.branches_breakdown && summary.branches_breakdown.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {summary.branches_breakdown.map((b) => (
                  <Card key={b.branch} className="p-5 border-2 border-[#065F46]/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-base text-[#065F46] dark:text-emerald-400">
                        حساب فرع {b.branch}
                      </span>
                      <Badge variant="gold">حساب مستقل</Badge>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1">
                      <div>
                        <div className="text-slate-500">صافي الخزنة</div>
                        <div className="text-lg font-extrabold text-[#065F46] dark:text-emerald-400">
                          {b.net_safe.toLocaleString()} ج.م
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">المتوقع تحصيله</div>
                        <div className="font-bold">{b.expected_tuition.toLocaleString()} ج.م</div>
                      </div>
                      <div>
                        <div className="text-slate-500">الإيرادات</div>
                        <div className="font-bold text-emerald-700">{b.total_income.toLocaleString()} ج.م</div>
                      </div>
                      <div>
                        <div className="text-slate-500">المصروفات والسلف</div>
                        <div className="font-bold text-red-600">{(b.total_expenses + b.open_advances).toLocaleString()} ج.م</div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}

            {/* Cash held by each collector (e.g. delegated teacher) */}
            {!isExpensesView && summary.collectors.length > 0 && (
              <Card className="p-5 space-y-3">
                <h2 className="font-extrabold text-base text-[#065F46] dark:text-emerald-400 flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  عُهدة الخزنة حسب المسؤول / المعلمة المفوضة
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {summary.collectors.map((c) => (
                    <div key={c.collector_id} className="p-3.5 rounded-xl border bg-emerald-50/40 dark:bg-emerald-950/20">
                      <div className="font-bold text-sm">{c.collector_name}</div>
                      <div className="text-xl font-extrabold text-[#065F46] dark:text-emerald-400 mt-1">
                        {c.net_cash.toLocaleString()} ج.م
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        تحصيل: {c.collected.toLocaleString()} • مصروفات: {c.expenses.toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Quick Collection Form (Revenues Only) */}
            {!isExpensesView && (
            <>
            <Card className="p-5 space-y-4 no-print">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-extrabold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-[#065F46]" />
                  دفع إيراد (مستحق على الطالب خلال الشهر / تبرع)
                </h2>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={collectMode === 'student' ? 'primary' : 'secondary'}
                    onClick={() => setCollectMode('student')}
                  >
                    دفع إيراد طالب
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={collectMode === 'donation' ? 'primary' : 'secondary'}
                    onClick={() => setCollectMode('donation')}
                  >
                    تبرع
                  </Button>
                </div>
              </div>

              <form onSubmit={handleCollectSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                {collectMode === 'student' ? (
                  <>
                    <Input
                      label="ابحث باسم الطالب أو كوده"
                      placeholder="ابحث..."
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                    />
                    <Select
                      label="اسم الطالب"
                      value={selectedStudentId}
                      onChange={(e) => {
                        setSelectedStudentId(e.target.value);
                        const st = allStudents.find((x) => String(x.student_id) === e.target.value);
                        if (st) setCollectAmount(String(st.monthly_fee || 50));
                      }}
                      required
                    >
                      <option value="">— اختر الطالب —</option>
                      {filteredStudents.map((s) => (
                        <option key={s.student_id} value={s.student_id}>
                          {s.name} ({s.student_code}) — مطلوب: {s.monthly_fee} ج.م
                        </option>
                      ))}
                    </Select>
                    <Select
                      label="نوع التحصيل"
                      value={feeKind}
                      onChange={(e) => setFeeKind(e.target.value as 'monthly' | 'revision' | 'other')}
                    >
                      <option value="monthly">اشتراك شهري</option>
                      <option value="revision">رسوم مراجعة</option>
                      <option value="other">تحصيل آخر</option>
                    </Select>
                  </>
                ) : (
                  <>
                    <Input
                      label="اسم المتبرع (اختياري)"
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                    />
                    {isAdmin && branchFilter === 'all' && (
                      <Select
                        label="تبع فرع"
                        value={entryBranch}
                        onChange={(e) => setEntryBranch(e.target.value as 'المنشأة الجديدة' | 'تاج العجم')}
                      >
                        <option value="المنشأة الجديدة">فرع المنشأة الجديدة</option>
                        <option value="تاج العجم">فرع تاج العجم</option>
                      </Select>
                    )}
                  </>
                )}

                <Input
                  label={
                    selectedStudentObj
                      ? `المبلغ المدفوع (المطلوب: ${selectedStudentObj.monthly_fee} ج.م)`
                      : 'المبلغ المدفوع (ج.م)'
                  }
                  type="number"
                  min={1}
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  required
                />
                <Input label="ملاحظة" value={collectNotes} onChange={(e) => setCollectNotes(e.target.value)} />
                <Button type="submit" disabled={collecting} className="alwah-shimmer-btn">
                  <Plus className="w-4 h-4" />
                  {collecting ? 'جاري التسجيل...' : 'تأكيد التحصيل'}
                </Button>
              </form>
            </Card>

            {/* Paid vs Unpaid Students (Compact: 2 items by default) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-base text-red-700 dark:text-red-400">
                    طلاب لم يدفعوا بعد ({summary.unpaid_count})
                  </h3>
                  <Badge variant="slate">معفى: {summary.exempt_count}</Badge>
                </div>
                <div className="space-y-2">
                  {(showAllUnpaid ? summary.unpaid_students : summary.unpaid_students.slice(0, 2)).map((st) => (
                    <div key={st.student_id} className="flex items-center justify-between p-2.5 rounded-xl border bg-red-50/40 dark:bg-red-950/20 text-xs">
                      <div>
                        <div className="font-bold">{st.name} ({st.student_code})</div>
                        <div className="text-slate-500">المطلوب: {st.monthly_fee} ج.م • المتبقي: {st.remaining} ج.م</div>
                      </div>
                      <Button
                        size="sm"
                        className="no-print"
                        onClick={() => {
                          setCollectMode('student');
                          setSelectedStudentId(String(st.student_id));
                          setCollectAmount(String(st.remaining || st.monthly_fee));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        دفع إيراد
                      </Button>
                    </div>
                  ))}
                  {summary.unpaid_students.length === 0 && (
                    <p className="text-xs text-slate-400 py-2">تم تحصيل الإيرادات من جميع الطلاب.</p>
                  )}
                </div>
                {summary.unpaid_students.length > 2 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="w-full no-print"
                    onClick={() => setShowAllUnpaid((v) => !v)}
                  >
                    {showAllUnpaid ? 'إظهار أول 2 فقط' : `عرض الكل (${summary.unpaid_students.length})`}
                  </Button>
                )}
              </Card>

              <Card className="p-5 space-y-3">
                <h3 className="font-extrabold text-base text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-5 h-5" />
                  الطلاب الذين دفعوا ({summary.paid_count})
                </h3>
                <div className="space-y-2">
                  {(showAllPaid ? summary.paid_students : summary.paid_students.slice(0, 2)).map((st) => (
                    <div key={st.student_id} className="flex items-center justify-between p-2.5 rounded-xl border bg-emerald-50/40 dark:bg-emerald-950/20 text-xs">
                      <div>
                        <div className="font-bold">{st.name} ({st.student_code})</div>
                        <div className="text-slate-500">
                          شهري: {st.paid_amount} ج.م {st.revision_amount > 0 ? `• مراجعة: ${st.revision_amount} ج.م` : ''}
                        </div>
                      </div>
                      <Badge variant="emerald">دفع ✓</Badge>
                    </div>
                  ))}
                  {summary.paid_students.length === 0 && (
                    <p className="text-xs text-slate-400 py-2">لا توجد مدفوعات مسجلة لهذا الشهر بعد.</p>
                  )}
                </div>
                {summary.paid_students.length > 2 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="w-full no-print"
                    onClick={() => setShowAllPaid((v) => !v)}
                  >
                    {showAllPaid ? 'إظهار أول 2 فقط' : `عرض الكل (${summary.paid_students.length})`}
                  </Button>
                )}
              </Card>
            </div>
            </>
            )}

            {/* Admin Expenses & General Ledger (Separated Expenses View) */}
            {isAdmin && isExpensesView && (
              <Card className="p-5 space-y-4 no-print">
                <h2 className="font-extrabold text-base">تسجيل مصروف جديد</h2>
                <form onSubmit={handleCreateFinance} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                  <Select label="النوع" value={type} onChange={(e) => setType(e.target.value as 'income' | 'expense')}>
                    <option value="expense">مصروف</option>
                    <option value="income">إيراد عام</option>
                  </Select>
                  <Input label="التصنيف" value={category} onChange={(e) => setCategory(e.target.value)} required />
                  <Input label="الوصف (اختياري)" value={description} onChange={(e) => setDescription(e.target.value)} />
                  <Input label="المبلغ" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} required />
                  <Input label="التاريخ" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
                  <Button type="submit">
                    <Plus className="w-4 h-4" />
                    إضافة
                  </Button>
                </form>

                {records.length > 0 && (
                  <>
                  <div className="overflow-x-auto border rounded-xl">
                    <table className="w-full text-sm text-right">
                      <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs">
                        <tr>
                          <th className="py-2 px-3">التاريخ</th>
                          <th className="py-2 px-3">النوع</th>
                          <th className="py-2 px-3">التصنيف</th>
                          <th className="py-2 px-3">الوصف</th>
                          <th className="py-2 px-3">المبلغ</th>
                          <th className="py-2 px-3">حذف</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {(showAllExpenses ? records : records.slice(0, 2)).map((r) => (
                          <tr key={r.id}>
                            <td className="py-2 px-3 text-xs">{r.date}</td>
                            <td className="py-2 px-3">
                              <Badge variant={r.type === 'income' ? 'emerald' : 'red'}>
                                {r.type === 'income' ? 'إيراد' : 'مصروف'}
                              </Badge>
                            </td>
                            <td className="py-2 px-3 font-bold">{r.category}</td>
                            <td className="py-2 px-3 text-xs">{r.description || '—'}</td>
                            <td className="py-2 px-3 font-bold">{r.amount.toLocaleString()} ج.م</td>
                            <td className="py-2 px-3">
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminApi.deleteFinance(r.id);
                                  showToast('تم الحذف');
                                  load();
                                }}
                                className="text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {records.length > 2 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="w-full"
                      onClick={() => setShowAllExpenses((v) => !v)}
                    >
                      {showAllExpenses ? 'إظهار أول 2 فقط' : `عرض الكل (${records.length})`}
                    </Button>
                  )}
                  </>
                )}
              </Card>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
