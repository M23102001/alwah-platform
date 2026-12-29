import { useEffect, useState, type FormEvent } from 'react';
import { Clock, Plus, UserCheck, UserX, Wallet } from 'lucide-react';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { adminApi } from '../../services/admin.api';
import { treasuryApi, type TreasurySummary } from '../../services/treasury.api';
import type { AdminUserRow, SalaryRecord } from '../../types';

export function AdminSalariesPage() {
  const { showToast } = useToast();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [salaries, setSalaries] = useState<SalaryRecord[]>([]);
  const [staff, setStaff] = useState<AdminUserRow[]>([]);
  const [teacherAtt, setTeacherAtt] = useState<
    Array<{
      teacher_id: number;
      name: string;
      role: string;
      check_in_time: string | null;
      check_out_time: string | null;
      status: 'present' | 'absent' | 'excused' | null;
    }>
  >([]);
  const [treasury, setTreasury] = useState<TreasurySummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [userId, setUserId] = useState('');
  const [baseSalary, setBaseSalary] = useState('');
  const [bonuses, setBonuses] = useState('0');
  const [deductions, setDeductions] = useState('0');

  // Staff Advance form
  const [advUserId, setAdvUserId] = useState('');
  const [advAmount, setAdvAmount] = useState('');
  const [advReason, setAdvReason] = useState('');

  const load = () => {
    setLoading(true);
    Promise.all([
      adminApi.listSalaries(month),
      adminApi.listUsers(),
      adminApi.listTeacherAttendance(attendanceDate),
      treasuryApi.getSummary(month).catch(() => null),
    ])
      .then(([sRes, uRes, attRes, trRes]) => {
        setSalaries(sRes.salaries);
        const staffList = uRes.users.filter((u) => u.role === 'teacher' || u.role === 'admin');
        setStaff(staffList);
        if (!userId && staffList[0]) setUserId(String(staffList[0].id));
        if (!advUserId && staffList[0]) setAdvUserId(String(staffList[0].id));
        setTeacherAtt(attRes.records);
        if (trRes) setTreasury(trRes.summary);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [month, attendanceDate]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createSalary({
        user_id: Number(userId),
        base_salary: Number(baseSalary),
        bonuses: Number(bonuses) || 0,
        deductions: Number(deductions) || 0,
        month,
        paid_status: 'pending',
      });
      showToast('تم إضافة كشف الراتب');
      setBaseSalary('');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر الإضافة', 'error');
    }
  };

  const handleAddAdvance = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await treasuryApi.createAdvance({
        user_id: Number(advUserId),
        amount: Number(advAmount),
        month,
        reason: advReason,
      });
      showToast('تم تسجيل السلفة وخصمها من صافي الخزنة');
      setAdvAmount('');
      setAdvReason('');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تسجيل السلفة', 'error');
    }
  };

  const nowTime = () => new Date().toTimeString().slice(0, 5);
  const expectedSalariesTotal = salaries.reduce((s, r) => s + r.base_salary + r.bonuses - r.deductions, 0);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              رواتب المعلمين والحضور والانصراف والسُلف
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              إدارة الرواتب المتوقعة، حضور وانصراف المعلمين والمعلمات، والسُلف المخصومة من صافي الخزنة
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Input label="الشهر" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            <Input label="تاريخ الحضور" type="date" value={attendanceDate} onChange={(e) => setAttendanceDate(e.target.value)} />
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4">
            <div className="text-xs text-slate-500">المفروض يخرج رواتب آخر الشهر</div>
            <div className="text-2xl font-extrabold text-[#065F46] dark:text-emerald-400 mt-1">
              {expectedSalariesTotal.toLocaleString()} ج.م
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-slate-500">السُلف المفتوحة ({month})</div>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">
              {(treasury?.open_advances ?? 0).toLocaleString()} ج.م
            </div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-slate-500">صافي الخزنة المتاح بعد الرواتب والسلف</div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {(treasury?.net_safe ?? 0).toLocaleString()} ج.م
            </div>
          </Card>
        </div>

        {/* Teacher Check-in / Check-out */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2 font-extrabold text-lg text-[#065F46] dark:text-emerald-400">
            <Clock className="w-5 h-5" />
            <span>سجل حضور وانصراف المعلمين والمعلمات ({attendanceDate})</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs">
                <tr>
                  <th className="py-2.5 px-3">المعلم / المعلمة</th>
                  <th className="py-2.5 px-3">الحالة</th>
                  <th className="py-2.5 px-3">الحضور</th>
                  <th className="py-2.5 px-3">الانصراف</th>
                  <th className="py-2.5 px-3">تسجيل سريع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {teacherAtt.map((t) => (
                  <tr key={t.teacher_id}>
                    <td className="py-2.5 px-3 font-bold">{t.name}</td>
                    <td className="py-2.5 px-3">
                      {t.status === 'present' ? (
                        <Badge variant="emerald">حاضر</Badge>
                      ) : t.status === 'absent' ? (
                        <Badge variant="red">غائب</Badge>
                      ) : t.status === 'excused' ? (
                        <Badge variant="gold">بعذر</Badge>
                      ) : (
                        <Badge variant="slate">لم يُسجّل</Badge>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs">{t.check_in_time ?? '—'}</td>
                    <td className="py-2.5 px-3 font-mono text-xs">{t.check_out_time ?? '—'}</td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={async () => {
                            await adminApi.upsertTeacherAttendance({
                              teacher_id: t.teacher_id,
                              date: attendanceDate,
                              check_in_time: nowTime(),
                              status: 'present',
                            });
                            showToast(`تم تسجيل حضور ${t.name}`);
                            load();
                          }}
                        >
                          <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                          حضور
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={async () => {
                            await adminApi.upsertTeacherAttendance({
                              teacher_id: t.teacher_id,
                              date: attendanceDate,
                              check_out_time: nowTime(),
                              status: 'present',
                            });
                            showToast(`تم تسجيل انصراف ${t.name}`);
                            load();
                          }}
                        >
                          انصراف
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            await adminApi.upsertTeacherAttendance({
                              teacher_id: t.teacher_id,
                              date: attendanceDate,
                              status: 'absent',
                            });
                            showToast(`تم تسجيل غياب ${t.name}`);
                            load();
                          }}
                        >
                          <UserX className="w-3.5 h-3.5 text-red-600" />
                          غياب
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Add Salary */}
        <Card className="p-5">
          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <Select label="الموظف" value={userId} onChange={(e) => setUserId(e.target.value)} required>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Input label="الراتب الأساسي" type="number" value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} required />
            <Input label="المكافآت" type="number" value={bonuses} onChange={(e) => setBonuses(e.target.value)} />
            <Input label="الخصومات" type="number" value={deductions} onChange={(e) => setDeductions(e.target.value)} />
            <Button type="submit">
              <Plus className="w-4 h-4" />
              إضافة راتب
            </Button>
          </form>
        </Card>

        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-6"><Skeleton className="h-40 w-full" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b">
                  <tr>
                    <th className="py-3 px-4 font-bold">الموظف</th>
                    <th className="py-3 px-4 font-bold">الأساسي</th>
                    <th className="py-3 px-4 font-bold">المكافآت</th>
                    <th className="py-3 px-4 font-bold">الخصومات</th>
                    <th className="py-3 px-4 font-bold">الصافي</th>
                    <th className="py-3 px-4 font-bold">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {salaries.map((s) => {
                    const net = s.base_salary + s.bonuses - s.deductions;
                    return (
                      <tr key={s.id}>
                        <td className="py-3 px-4 font-bold">{s.staff_name}</td>
                        <td className="py-3 px-4">{s.base_salary.toLocaleString()}</td>
                        <td className="py-3 px-4 text-emerald-700">+{s.bonuses.toLocaleString()}</td>
                        <td className="py-3 px-4 text-red-600">-{s.deductions.toLocaleString()}</td>
                        <td className="py-3 px-4 font-extrabold">{net.toLocaleString()} ج.م</td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            className="cursor-pointer"
                            onClick={async () => {
                              const next = s.paid_status === 'paid' ? 'pending' : 'paid';
                              await adminApi.updateSalary(s.id, { paid_status: next });
                              showToast('تم تحديث حالة الصرف');
                              load();
                            }}
                          >
                            <Badge variant={s.paid_status === 'paid' ? 'emerald' : 'gold'}>
                              {s.paid_status === 'paid' ? 'تم الصرف (خُصم)' : 'قيد الانتظار'}
                            </Badge>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Staff Advances (السُلف) */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2 font-extrabold text-lg text-[#D97706]">
            <Wallet className="w-5 h-5" />
            <span>السُلف (تُخصم تلقائياً من صافي الخزنة)</span>
          </div>
          <form onSubmit={handleAddAdvance} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <Select label="الموظف / المعلم" value={advUserId} onChange={(e) => setAdvUserId(e.target.value)} required>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </Select>
            <Input label="مبلغ السلفة (ج.م)" type="number" value={advAmount} onChange={(e) => setAdvAmount(e.target.value)} required />
            <Input label="السبب / ملاحظة" value={advReason} onChange={(e) => setAdvReason(e.target.value)} />
            <Button type="submit" variant="gold">
              <Plus className="w-4 h-4" />
              تسجيل سلفة
            </Button>
          </form>

          {treasury && treasury.advances.length > 0 && (
            <div className="overflow-x-auto border rounded-xl">
              <table className="w-full text-sm text-right">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs">
                  <tr>
                    <th className="py-2 px-3">الاسم</th>
                    <th className="py-2 px-3">المبلغ</th>
                    <th className="py-2 px-3">السبب</th>
                    <th className="py-2 px-3">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {treasury.advances.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 px-3 font-bold">{a.staff_name}</td>
                      <td className="py-2 px-3 font-bold text-amber-700">{a.amount.toLocaleString()} ج.م</td>
                      <td className="py-2 px-3 text-xs">{a.reason || '—'}</td>
                      <td className="py-2 px-3">
                        <Select
                          value={a.status}
                          onChange={async (e) => {
                            await treasuryApi.updateAdvanceStatus(a.id, e.target.value as 'open' | 'deducted' | 'repaid');
                            showToast('تم تحديث حالة السلفة');
                            load();
                          }}
                        >
                          <option value="open">مفتوحة (مخصومة من الخزنة)</option>
                          <option value="deducted">تم خصمها من الراتب</option>
                          <option value="repaid">تم سدادها</option>
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
