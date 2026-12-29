import { useEffect, useState } from 'react';
import { Printer, Wallet } from 'lucide-react';
import { Badge, Button, Card } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { portalApi } from '../services/portal.api';

interface SalaryRow {
  id: number;
  month: string;
  base_salary: number;
  bonus: number;
  deductions: number;
  net_salary: number;
  status: string;
  paid_at: string | null;
  notes: string | null;
}

interface AdvanceRow {
  id: number;
  amount: number;
  reason: string;
  status: string;
  created_at: string;
}

export function TeacherSalaryPage() {
  const { user } = useAuth();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [salaries, setSalaries] = useState<SalaryRow[]>([]);
  const [advances, setAdvances] = useState<AdvanceRow[]>([]);
  const [stats, setStats] = useState({ total_sessions: 0, completed_sessions: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    portalApi
      .getTeacherSalary()
      .then((res) => {
        setSalaries(res.salaries);
        setAdvances(res.advances);
        setStats(res.session_stats);
      })
      .finally(() => setLoading(false));
  }, []);

  const latest = salaries[0] ?? null;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="w-6 h-6 text-[#065F46] dark:text-amber-400" />
              <span>{isAr ? 'تقرير المستحقات والرواتب' : 'Salary Report & Previous Salaries'}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isAr
                ? `كشف مستحقات المعلم: ${user?.name ?? ''}`
                : `Salary & session statement for ${user?.name ?? ''}`}
            </p>
          </div>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="w-4 h-4" />
            <span>{isAr ? 'طباعة كشف الحساب' : 'Print Statement'}</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isAr ? 'إجمالي الحصص المسجلة' : 'Total Scheduled Classes'}
            </div>
            <div className="text-2xl font-extrabold text-[#065F46] dark:text-amber-300 mt-1">
              {stats.total_sessions}
            </div>
          </Card>
          <Card className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isAr ? 'الحصص المكتملة' : 'Completed Classes'}
            </div>
            <div className="text-2xl font-extrabold text-[#166534] dark:text-emerald-400 mt-1">
              {stats.completed_sessions}
            </div>
          </Card>
          <Card className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {isAr ? 'آخر صافي راتب' : 'Latest Net Salary'}
            </div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {latest ? `${latest.net_salary} ${isAr ? 'ج.م' : 'EGP'}` : '—'}
            </div>
          </Card>
        </div>

        <Card className="p-5 space-y-4">
          <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
            {isAr ? 'سجل الرواتب الشهرية السابقة' : 'Previous Monthly Salaries'}
          </h2>
          {loading ? (
            <div className="h-32 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ) : salaries.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              {isAr ? 'لا توجد كشوف رواتب مسجلة بعد.' : 'No salary records yet.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-start">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <th className="py-2.5 px-3 text-start">{isAr ? 'الشهر' : 'Month'}</th>
                    <th className="py-2.5 px-3 text-start">{isAr ? 'الأساسي' : 'Base'}</th>
                    <th className="py-2.5 px-3 text-start">{isAr ? 'مكافآت' : 'Bonus'}</th>
                    <th className="py-2.5 px-3 text-start">{isAr ? 'خصومات / سلف' : 'Deductions'}</th>
                    <th className="py-2.5 px-3 text-start">{isAr ? 'الصافي' : 'Net'}</th>
                    <th className="py-2.5 px-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody>
                  {salaries.map((s) => (
                    <tr key={s.id} className="border-b border-slate-100 dark:border-slate-800/60">
                      <td className="py-2.5 px-3 font-bold">{s.month}</td>
                      <td className="py-2.5 px-3">{s.base_salary}</td>
                      <td className="py-2.5 px-3 text-emerald-600">+{s.bonus}</td>
                      <td className="py-2.5 px-3 text-rose-600">-{s.deductions}</td>
                      <td className="py-2.5 px-3 font-extrabold">{s.net_salary}</td>
                      <td className="py-2.5 px-3">
                        <Badge variant={s.status === 'paid' ? 'emerald' : 'gold'}>
                          {s.status === 'paid'
                            ? isAr
                              ? 'تم الصرف'
                              : 'Paid'
                            : isAr
                            ? 'قيد الصرف'
                            : 'Pending'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {advances.length > 0 && (
          <Card className="p-5 space-y-3">
            <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
              {isAr ? 'السلف المسجلة' : 'Recorded Advances'}
            </h2>
            <div className="space-y-2">
              {advances.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-bold">{a.amount} ج.م</span> — {a.reason || (isAr ? 'سلفة' : 'Advance')}
                  </div>
                  <Badge variant={a.status === 'settled' ? 'emerald' : 'gold'}>{a.status}</Badge>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
