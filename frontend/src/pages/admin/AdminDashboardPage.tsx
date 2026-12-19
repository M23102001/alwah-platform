import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, GraduationCap, Users, UserCheck, UserX, Wallet } from 'lucide-react';
import { Badge, Card, Input, Skeleton } from '../../components/ui';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { adminApi } from '../../services/admin.api';
import { teacherApi } from '../../services/teacher.api';
import type { AdminKpis, DailyAttendanceResponse } from '../../types';

export function AdminDashboardPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [kpis, setKpis] = useState<AdminKpis | null>(null);
  const [attendance, setAttendance] = useState<DailyAttendanceResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([adminApi.getKpis(month), teacherApi.getDailyAttendance(attendanceDate)])
      .then(([kpiRes, attRes]) => {
        setKpis(kpiRes.kpis);
        setAttendance(attRes);
      })
      .finally(() => setLoading(false));
  }, [month, attendanceDate]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {isAr ? 'لوحة القيادة التنفيذية' : 'Executive Dashboard'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {isAr ? 'نظرة شاملة على مؤشرات أكاديمية أَلْوَاح' : 'Overview of Alwah Academy key metrics'}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <Input
              label={isAr ? 'الشهر' : 'Month'}
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
            <Input
              label={isAr ? 'تاريخ الحضور' : 'Attendance Date'}
              type="date"
              value={attendanceDate}
              onChange={(e) => setAttendanceDate(e.target.value)}
            />
          </div>
        </div>

        {loading || !kpis ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {isAr ? 'الطلاب النشطون' : 'Active Students'}
                  </div>
                  <div className="text-3xl font-extrabold text-[#065F46] dark:text-emerald-400 mt-1">
                    {kpis.total_students}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-[#065F46] dark:text-emerald-400 flex items-center justify-center">
                  <Users className="w-6 h-6" />
                </div>
              </Card>

              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {isAr ? 'عدد الحلقات' : 'Total Classes'}
                  </div>
                  <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                    {kpis.total_classes}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
                  <GraduationCap className="w-6 h-6" />
                </div>
              </Card>

              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {isAr ? 'الهيئة التعليمية والإدارية' : 'Teachers & Staff'}
                  </div>
                  <div className="text-3xl font-extrabold text-[#D97706] mt-1">{kpis.total_staff}</div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950 text-[#D97706] flex items-center justify-center">
                  <UserCheck className="w-6 h-6" />
                </div>
              </Card>

              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {isAr ? 'دخل الشهر' : 'Monthly Income'}
                  </div>
                  <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1">
                    {kpis.monthly_income.toLocaleString()} {isAr ? 'ج.م' : 'EGP'}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <ArrowDownLeft className="w-6 h-6" />
                </div>
              </Card>

              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {isAr ? 'مصروفات الشهر' : 'Monthly Expenses'}
                  </div>
                  <div className="text-2xl font-extrabold text-red-600 dark:text-red-400 mt-1">
                    {kpis.monthly_expenses.toLocaleString()} {isAr ? 'ج.م' : 'EGP'}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950 text-red-600 dark:text-red-400 flex items-center justify-center">
                  <ArrowUpRight className="w-6 h-6" />
                </div>
              </Card>

              <Card className="p-5 flex items-center justify-between bg-[#065F46] text-white border-none">
                <div>
                  <div className="text-sm text-emerald-100">
                    {isAr ? 'صافي الرصيد الشهري' : 'Net Monthly Balance'}
                  </div>
                  <div className="text-2xl font-extrabold text-amber-300 mt-1">
                    {kpis.net_balance.toLocaleString()} {isAr ? 'ج.م' : 'EGP'}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
                  <Wallet className="w-6 h-6 text-amber-300" />
                </div>
              </Card>
            </div>

            {attendance && (
              <Card className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {isAr ? `إحصائيات الحضور والغياب (${attendance.date})` : `Daily Attendance (${attendance.date})`}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isAr
                        ? 'الطلاب الذين سمّعوا اليوم يُحسبون حضور، ومن لم يسمّع يُحسب غياب'
                        : 'Students with logged recitation are marked present; others are marked absent'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="emerald">
                      <UserCheck className="w-3.5 h-3.5 me-1" />
                      {isAr ? `حضر: ${attendance.present_count}` : `Present: ${attendance.present_count}`}
                    </Badge>
                    <Badge variant="red">
                      <UserX className="w-3.5 h-3.5 me-1" />
                      {isAr ? `غياب: ${attendance.absent_count}` : `Absent: ${attendance.absent_count}`}
                    </Badge>
                    <Badge variant="gold">{attendance.attendance_rate}%</Badge>
                  </div>
                </div>

                {attendance.absent.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-red-700 dark:text-red-400">
                      {isAr ? 'قائمة الغائبين:' : 'Absent Students:'}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {attendance.absent.map((st) => (
                        <span
                          key={st.student_id}
                          className="text-xs px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-900"
                        >
                          {st.name} ({st.student_code})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
