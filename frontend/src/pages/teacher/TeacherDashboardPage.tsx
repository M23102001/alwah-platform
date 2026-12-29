import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, UserCheck, Users, UserX, Video } from 'lucide-react';
import { HomeBannerCarousel } from '../../components/HomeBannerCarousel';
import { NextClassPanel } from '../../components/NextClassPanel';
import { Badge, Button, Card, Input, Skeleton, StatCard } from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { sessionApi } from '../../services/session.api';
import { teacherApi } from '../../services/teacher.api';
import type { DailyAttendanceResponse } from '../../types';

export function TeacherDashboardPage() {
  const { user } = useAuth();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [studentsCount, setStudentsCount] = useState(0);
  const [activeSessions, setActiveSessions] = useState(0);
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attendance, setAttendance] = useState<DailyAttendanceResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      teacherApi.listStudents(),
      sessionApi.list(),
      teacherApi.getDailyAttendance(attendanceDate),
    ])
      .then(([st, ss, att]) => {
        setStudentsCount(st.students.length);
        setActiveSessions(ss.sessions.filter((s) => s.is_active === 1).length);
        setAttendance(att);
      })
      .finally(() => setLoading(false));
  }, [attendanceDate]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-black/6 dark:border-emerald-200/10">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#9A7220] dark:text-[#E6C574] uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C9A14A]" />
              {isAr ? 'بوابة المعلم' : 'Teacher Workspace'}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F1B17] dark:text-[#F3F1EA] tracking-tight">
              {isAr ? `مرحباً، ${user?.name}` : `Welcome, ${user?.name}`}
            </h1>
            <p className="text-xs sm:text-sm text-[#5E6D67] dark:text-[#8FA39B]">
              {isAr ? 'إدارة التسميع اليومي، الحلقات المباشرة، والاختبارات' : 'Manage daily recitation, live classes, and exams'}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2.5">
            <Input
              label={isAr ? 'تاريخ الحضور' : 'Attendance Date'}
              type="date"
              value={attendanceDate}
              onChange={(e) => setAttendanceDate(e.target.value)}
            />
            <Link to="/teacher/recitation">
              <Button variant="gold">
                <BookOpen className="w-4 h-4" />
                {isAr ? 'بدء التسميع' : 'Start Recitation'}
              </Button>
            </Link>
          </div>
        </div>

        <HomeBannerCarousel />
        <NextClassPanel />

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard label={isAr ? 'إجمالي الطلاب' : 'Total Students'} value={studentsCount} icon={<Users className="w-5 h-5" />} tone="emerald" />
              <StatCard label={isAr ? 'حضور اليوم' : 'Present Today'} value={attendance?.present_count ?? 0} icon={<UserCheck className="w-5 h-5" />} tone="gold" />
              <StatCard label={isAr ? 'غياب اليوم' : 'Absent Today'} value={attendance?.absent_count ?? 0} icon={<UserX className="w-5 h-5" />} tone="rose" />
              <StatCard
                label={isAr ? 'الحلقات النشطة الآن' : 'Active Live Sessions'}
                value={activeSessions}
                hint={isAr ? 'نسبة الحضور: ' + (attendance?.attendance_rate ?? 0) + '%' : `Attendance: ${attendance?.attendance_rate ?? 0}%`}
                icon={<Video className="w-5 h-5" />}
                featured
              />
            </div>

            {attendance && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="p-5 space-y-3">
                  <div className="flex items-center justify-between pb-3 border-b border-black/6 dark:border-emerald-200/10">
                    <h2 className="font-bold text-sm text-[#0F1B17] dark:text-[#F3F1EA] flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-[#065F46] dark:text-emerald-400" />
                      {isAr ? `الحاضرون (${attendance.present_count})` : `Present (${attendance.present_count})`}
                    </h2>
                    <Badge variant="emerald">{attendance.attendance_rate}%</Badge>
                  </div>
                  {attendance.present.length === 0 ? (
                    <p className="text-xs text-[#5E6D67] dark:text-[#8FA39B] py-4 text-center">
                      {isAr ? 'لم يتم تسجيل حضور لهذا اليوم بعد.' : 'No attendance recorded for this date.'}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {attendance.present.map((st) => (
                        <div
                          key={st.student_id}
                          className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-[#0F1B17] dark:text-[#F3F1EA]">{st.name}</div>
                            <div className="text-[#5E6D67] dark:text-[#8FA39B] tabular-nums">
                              {st.lawh_surah_name} ({st.lawh_from}-{st.lawh_to})
                            </div>
                          </div>
                          <Badge variant="emerald">{st.lawh_grade}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card className="p-5 space-y-3">
                  <div className="flex items-center justify-between pb-3 border-b border-black/6 dark:border-emerald-200/10">
                    <h2 className="font-bold text-sm text-[#0F1B17] dark:text-[#F3F1EA] flex items-center gap-2">
                      <UserX className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                      {isAr ? `الغياب (${attendance.absent_count})` : `Absent (${attendance.absent_count})`}
                    </h2>
                    <Badge variant="red">{attendance.absent_count}</Badge>
                  </div>
                  {attendance.absent.length === 0 ? (
                    <p className="text-xs text-[#065F46] dark:text-emerald-300 font-semibold py-4 text-center">
                      {isAr ? 'ما شاء الله! جميع الطلاب حضروا اليوم.' : 'All students attended today!'}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {attendance.absent.map((st) => (
                        <div
                          key={st.student_id}
                          className="flex items-center justify-between p-3 rounded-xl bg-rose-500/[0.06] border border-rose-500/20 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-[#0F1B17] dark:text-[#F3F1EA]">
                              {st.name} <span className="font-mono text-[10px] text-[#5E6D67] dark:text-[#8FA39B]">({st.student_code})</span>
                            </div>
                            <div className="text-[#5E6D67] dark:text-[#8FA39B] tabular-nums" dir="ltr">
                              {st.phone || st.parent_phone}
                            </div>
                          </div>
                          <Link to={`/teacher/recitation?studentId=${st.student_id}`}>
                            <Button size="sm" variant="secondary">
                              {isAr ? 'تسميع' : 'Recite'}
                            </Button>
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
