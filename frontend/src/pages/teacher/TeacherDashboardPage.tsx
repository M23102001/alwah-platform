import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, UserCheck, Users, UserX, Video } from 'lucide-react';
import { Badge, Button, Card, Input, Skeleton } from '../../components/ui';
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
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {isAr ? `مرحباً، ${user?.name}` : `Welcome, ${user?.name}`}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isAr
                ? 'بوابة المعلم لمتابعة التسميع والاختبارات والحضور اليومي'
                : 'Teacher portal for recitation, exams, and daily attendance'}
            </p>
          </div>
          <Input
            label={isAr ? 'تاريخ إحصائيات الحضور' : 'Attendance Date'}
            type="date"
            value={attendanceDate}
            onChange={(e) => setAttendanceDate(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {isAr ? 'إجمالي الطلاب' : 'Total Students'}
                  </div>
                  <div className="text-3xl font-extrabold text-[#065F46] dark:text-emerald-400 mt-1">
                    {studentsCount}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-[#065F46] dark:text-emerald-400 flex items-center justify-center">
                  <Users className="w-6 h-6" />
                </div>
              </Card>

              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {isAr ? 'حضور اليوم' : 'Present Today'}
                  </div>
                  <div className="text-3xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1">
                    {attendance?.present_count ?? 0}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <UserCheck className="w-6 h-6" />
                </div>
              </Card>

              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {isAr ? 'غياب اليوم' : 'Absent Today'}
                  </div>
                  <div className="text-3xl font-extrabold text-red-600 dark:text-red-400 mt-1">
                    {attendance?.absent_count ?? 0}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950 text-red-600 dark:text-red-400 flex items-center justify-center">
                  <UserX className="w-6 h-6" />
                </div>
              </Card>

              <Card className="p-5 flex flex-col justify-between gap-3 bg-emerald-950 text-white border-none">
                <div className="text-xs text-emerald-100 flex items-center gap-2">
                  <Video className="w-4 h-4 text-amber-300" />
                  {isAr ? `حلقات نشطة: ${activeSessions}` : `Active Sessions: ${activeSessions}`}
                </div>
                <Link to="/teacher/recitation">
                  <Button variant="gold" className="w-full">
                    <BookOpen className="w-4 h-4" />
                    {isAr ? 'بدء التسميع الآن' : 'Start Recitation'}
                  </Button>
                </Link>
              </Card>
            </div>

            {attendance && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <UserCheck className="w-5 h-5 text-emerald-600" />
                      {isAr ? `الحاضرون (${attendance.present_count})` : `Present (${attendance.present_count})`}
                    </h2>
                    <Badge variant="emerald">{attendance.attendance_rate}%</Badge>
                  </div>
                  {attendance.present.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {isAr ? 'لم يتم تسجيل حضور لهذا اليوم بعد.' : 'No attendance recorded for this date.'}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {attendance.present.map((st) => (
                        <div
                          key={st.student_id}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900 text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">{st.name}</div>
                            <div className="text-slate-500">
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
                  <div className="flex items-center justify-between">
                    <h2 className="font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <UserX className="w-5 h-5 text-red-600" />
                      {isAr ? `الغياب (${attendance.absent_count})` : `Absent (${attendance.absent_count})`}
                    </h2>
                    <Badge variant="red">{attendance.absent_count}</Badge>
                  </div>
                  {attendance.absent.length === 0 ? (
                    <p className="text-xs text-emerald-700 font-semibold">
                      {isAr ? 'ما شاء الله! جميع الطلاب حضروا اليوم.' : 'All students attended today!'}
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {attendance.absent.map((st) => (
                        <div
                          key={st.student_id}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-red-50/60 dark:bg-red-950/30 border border-red-200/70 dark:border-red-900 text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">
                              {st.name} ({st.student_code})
                            </div>
                            <div className="text-slate-500" dir="ltr">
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
