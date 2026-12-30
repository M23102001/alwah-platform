import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, GraduationCap, Users, UserCheck, UserX, Video, Wallet } from 'lucide-react';
import { Badge, Button, Card, Input, Skeleton, StatCard } from '../../components/ui';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { AcademyBanner } from '../../components/AcademyBanner';
import { adminApi } from '../../services/admin.api';
import { teacherApi } from '../../services/teacher.api';
import type { AdminKpis, DailyAttendanceResponse } from '../../types';

function AttendanceRing({ rate }: { rate: number }) {
  const clamped = Math.max(0, Math.min(100, rate));
  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  return (
    <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
      <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="7" className="text-black/8 dark:text-white/10" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="url(#alwahRingGrad)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
        <defs>
          <linearGradient id="alwahRingGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#D4B05F" />
          </linearGradient>
        </defs>
      </svg>
      <span className="absolute text-sm font-bold tabular-nums text-[#064E3B] dark:text-[#E6C574]">
        {clamped}%
      </span>
    </div>
  );
}

export function AdminDashboardPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [kpis, setKpis] = useState<AdminKpis | null>(null);
  const [attendance, setAttendance] = useState<DailyAttendanceResponse | null>(null);
  const [showAllAbsent, setShowAllAbsent] = useState(false);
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
        <AcademyBanner variant="hero" />

        {/* Executive Command Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-black/6 dark:border-emerald-200/10">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#9A7220] dark:text-[#E6C574] uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C9A14A]" />
              {isAr ? 'مركز القيادة التنفيذي' : 'Executive Overview'}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0F1B17] dark:text-[#F3F1EA] tracking-tight">
              {isAr ? 'لوحة القيادة التنفيذية' : 'Executive dashboard'}
            </h2>
            <p className="text-xs sm:text-sm text-[#5E6D67] dark:text-[#8FA39B]">
              {isAr ? 'متابعة مؤشرات الأداء، الحضور اليومي، والوضع المالي في مكان واحد' : 'Live KPIs, daily attendance, and financial snapshot'}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2.5">
            <Input label={isAr ? 'الشهر' : 'Month'} type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            <Input label={isAr ? 'تاريخ الحضور' : 'Attendance'} type="date" value={attendanceDate} onChange={(e) => setAttendanceDate(e.target.value)} />
            <Link to="/teacher/sessions">
              <Button variant="gold" size="md">
                <Video className="w-4 h-4" />
                {isAr ? 'الحلقات' : 'Sessions'}
              </Button>
            </Link>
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
              <StatCard
                label={isAr ? 'الطلاب النشطون' : 'Active Students'}
                value={kpis.total_students.toLocaleString()}
                icon={<Users className="w-5 h-5" />}
                tone="emerald"
              />
              <StatCard
                label={isAr ? 'عدد الحلقات' : 'Total Classes'}
                value={kpis.total_classes.toLocaleString()}
                icon={<GraduationCap className="w-5 h-5" />}
                tone="slate"
              />
              <StatCard
                label={isAr ? 'الهيئة التعليمية والإدارية' : 'Teachers & Staff'}
                value={kpis.total_staff.toLocaleString()}
                icon={<UserCheck className="w-5 h-5" />}
                tone="gold"
              />
              <StatCard
                label={isAr ? 'دخل الشهر' : 'Monthly Income'}
                value={`${kpis.monthly_income.toLocaleString()} ${isAr ? 'ج.م' : 'EGP'}`}
                icon={<ArrowDownLeft className="w-5 h-5" />}
                tone="emerald"
              />
              <StatCard
                label={isAr ? 'مصروفات الشهر' : 'Monthly Expenses'}
                value={`${kpis.monthly_expenses.toLocaleString()} ${isAr ? 'ج.م' : 'EGP'}`}
                icon={<ArrowUpRight className="w-5 h-5" />}
                tone="rose"
              />
              <StatCard
                label={isAr ? 'صافي الرصيد الشهري' : 'Net Monthly Balance'}
                value={`${kpis.net_balance.toLocaleString()} ${isAr ? 'ج.م' : 'EGP'}`}
                icon={<Wallet className="w-5 h-5" />}
                featured
              />
            </div>

            {attendance && (
              <Card className="p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <AttendanceRing rate={attendance.attendance_rate} />
                    <div>
                      <h2 className="text-lg font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
                        {isAr ? `الحضور والغياب اليومي` : 'Daily Attendance'}
                      </h2>
                      <p className="text-xs text-[#5E6D67] dark:text-[#8FA39B] mt-0.5 tabular-nums">
                        {attendance.date} •{' '}
                        {isAr
                          ? 'الطلاب الذين سمّعوا يُسجَّلون حضوراً تلقائياً'
                          : 'Students with logged recitation are marked present'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-2.5">
                        <Badge variant="emerald">
                          <UserCheck className="w-3 h-3 me-1" />
                          {isAr ? `حضر: ${attendance.present_count}` : `Present: ${attendance.present_count}`}
                        </Badge>
                        <Badge variant="red">
                          <UserX className="w-3 h-3 me-1" />
                          {isAr ? `غياب: ${attendance.absent_count}` : `Absent: ${attendance.absent_count}`}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>

                {attendance.absent.length > 0 && (
                  <div className="space-y-3 pt-4 border-t border-black/6 dark:border-emerald-200/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-rose-700 dark:text-rose-300">
                        {isAr ? `قائمة الغائبين (${attendance.absent.length})` : `Absent Students (${attendance.absent.length})`}
                      </div>
                      {attendance.absent.length > 4 && (
                        <button
                          type="button"
                          onClick={() => setShowAllAbsent((prev) => !prev)}
                          className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#F4F0E8] dark:bg-[#10201A] text-[#064E3B] dark:text-[#E6C574] hover:bg-[#EAE4D8] dark:hover:bg-[#162C24] cursor-pointer transition"
                        >
                          {showAllAbsent
                            ? isAr ? 'إخفاء' : 'Show Less'
                            : isAr ? `عرض الكل (+${attendance.absent.length - 4})` : `Show More (+${attendance.absent.length - 4})`}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {(showAllAbsent ? attendance.absent : attendance.absent.slice(0, 4)).map((st) => (
                        <div
                          key={st.student_id}
                          className="flex items-center justify-between gap-2 p-3 rounded-xl bg-rose-500/[0.06] border border-rose-500/20"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#0F1B17] dark:text-[#F3F1EA] truncate">
                              {st.name}
                            </div>
                            <div className="text-[11px] font-mono text-[#5E6D67] dark:text-[#8FA39B]">
                              {st.student_code}
                            </div>
                          </div>
                          <Badge variant="red">{isAr ? 'غائب' : 'Absent'}</Badge>
                        </div>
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
