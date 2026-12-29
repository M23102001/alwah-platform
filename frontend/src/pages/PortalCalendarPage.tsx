import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Plus,
  RefreshCw,
  Video,
  X,
} from 'lucide-react';
import { Badge, Button, Card, Input, Select } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { adminApi } from '../services/admin.api';
import { portalApi, type PortalSession } from '../services/portal.api';
import { teacherApi } from '../services/teacher.api';
import type { AdminUserRow, TeacherStudent } from '../types';

export function PortalCalendarPage() {
  const { user } = useAuth();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [sessions, setSessions] = useState<PortalSession[]>([]);
  const [userTz, setUserTz] = useState('Africa/Cairo');
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('month');
  const [selectedDayStr, setSelectedDayStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedSession, setSelectedSession] = useState<PortalSession | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [students, setStudents] = useState<TeacherStudent[]>([]);
  const [teachers, setTeachers] = useState<AdminUserRow[]>([]);

  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newDuration, setNewDuration] = useState('30');
  const [newStudentId, setNewStudentId] = useState('');
  const [newTeacherId, setNewTeacherId] = useState('');
  const [newRepeatDays, setNewRepeatDays] = useState('1');
  const [creating, setCreating] = useState(false);

  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleNote, setRescheduleNote] = useState('');
  const [savingReschedule, setSavingReschedule] = useState(false);

  const loadData = () => {
    setLoading(true);
    portalApi
      .getCalendar()
      .then((res) => {
        setSessions(res.sessions);
        setUserTz(res.user_timezone || 'Africa/Cairo');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
    if (user?.role === 'teacher' || user?.role === 'admin') {
      teacherApi
        .listStudents()
        .then((res) => setStudents(res.students))
        .catch(() => {});
    }
    if (user?.role === 'admin') {
      Promise.all([adminApi.listUsers('admin'), adminApi.listUsers('teacher')])
        .then(([aRes, tRes]) => {
          setTeachers([...aRes.users, ...tRes.users]);
        })
        .catch(() => {});
    }
  }, [user?.role]);

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarCells = useMemo(() => {
    const cells: Array<{ day: number | null; dateStr: string | null }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ day: null, dateStr: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr });
    }
    return cells;
  }, [year, month, firstDayOfWeek, daysInMonth]);

  const sessionsByDay = useMemo(() => {
    const map = new Map<string, PortalSession[]>();
    for (const s of sessions) {
      const d = new Date(s.scheduled_at);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const arr = map.get(key) ?? [];
      arr.push(s);
      map.set(key, arr);
    }
    return map;
  }, [sessions]);

  const dayNames = isAr
    ? ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDate) return;
    setCreating(true);
    try {
      await portalApi.createSession({
        title: newTitle.trim(),
        scheduled_at: new Date(newDate).toISOString(),
        duration_minutes: Number(newDuration) || 30,
        student_id: newStudentId ? Number(newStudentId) : null,
        teacher_id: user?.role === 'admin' && newTeacherId ? Number(newTeacherId) : null,
        repeat_days: Number(newRepeatDays) || 1,
        type: 'class',
      });
      setShowCreateModal(false);
      setNewTitle('');
      setNewDate('');
      setNewStudentId('');
      setNewTeacherId('');
      setNewRepeatDays('1');
      loadData();
    } finally {
      setCreating(false);
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSession) return;
    setSavingReschedule(true);
    try {
      await portalApi.rescheduleSession(selectedSession.id, {
        new_scheduled_at: rescheduleDate ? new Date(rescheduleDate).toISOString() : undefined,
        note: rescheduleNote,
      });
      setSelectedSession(null);
      setRescheduleDate('');
      setRescheduleNote('');
      loadData();
    } finally {
      setSavingReschedule(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarIcon className="w-6 h-6 text-[#065F46] dark:text-emerald-400" />
              <span>{isAr ? 'تقويم الحصص' : 'Classes Calendar'}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-amber-500" />
              <span>
                {isAr ? 'التوقيت المعروض حسب منطقتك:' : 'Displayed in your timezone:'} {userTz}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-xs font-bold">
              {(
                [
                  { id: 'month', ar: 'شهري', en: 'Month' },
                  { id: 'week', ar: 'أسبوعي', en: 'Week' },
                  { id: 'day', ar: 'يومي', en: 'Day' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    viewMode === m.id
                      ? 'bg-[#065F46] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {isAr ? m.ar : m.en}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => setCurrentMonth(new Date(year, month - 1, 1))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
              <span className="px-3 text-sm font-extrabold text-slate-800 dark:text-slate-100">
                {currentMonth.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
              <button
                type="button"
                onClick={() => setCurrentMonth(new Date(year, month + 1, 1))}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            </div>

            {(user?.role === 'teacher' || user?.role === 'admin') && (
              <Button onClick={() => setShowCreateModal(true)} className="text-xs">
                <Plus className="w-4 h-4" />
                <span>{isAr ? 'جدولة حصة' : 'Schedule Class'}</span>
              </Button>
            )}
          </div>
        </div>

        <Card className="p-3 sm:p-5 overflow-x-auto">
          {viewMode === 'day' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-extrabold text-sm text-slate-900 dark:text-white">
                  {isAr ? 'حصص يوم:' : 'Classes for:'} {selectedDayStr}
                </div>
                <input
                  type="date"
                  value={selectedDayStr}
                  onChange={(e) => setSelectedDayStr(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold"
                />
              </div>
              {(sessionsByDay.get(selectedDayStr) ?? []).length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  {isAr ? 'لا توجد حصص في هذا اليوم.' : 'No classes scheduled for this day.'}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {(sessionsByDay.get(selectedDayStr) ?? []).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSession(s)}
                      className="w-full text-start rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                    >
                      <div>
                        <div className="font-extrabold text-sm text-slate-900 dark:text-white">
                          {s.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {new Date(s.scheduled_at).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          • {s.duration_minutes} {isAr ? 'دقيقة' : 'min'}{' '}
                          {s.student_name ? `• ${s.student_name}` : ''}
                        </div>
                      </div>
                      <Badge variant={s.session_status === 'running' ? 'emerald' : 'gold'}>
                        {s.session_status}
                      </Badge>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : viewMode === 'week' ? (
            <div className="grid grid-cols-1 md:grid-cols-7 gap-2 min-w-[640px]">
              {Array.from({ length: 7 }, (_, i) => {
                const base = new Date(selectedDayStr);
                const startOfWeek = new Date(base);
                startOfWeek.setDate(base.getDate() - base.getDay() + i);
                const dateStr = startOfWeek.toISOString().slice(0, 10);
                const list = sessionsByDay.get(dateStr) ?? [];
                return (
                  <div
                    key={dateStr}
                    className="min-h-[160px] rounded-2xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-2"
                  >
                    <div className="text-xs font-extrabold text-center text-[#065F46] dark:text-amber-300">
                      {dayNames[i]} ({startOfWeek.getDate()})
                    </div>
                    <div className="space-y-1">
                      {list.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSelectedSession(s)}
                          className="w-full text-start rounded-lg px-2 py-1.5 text-[11px] font-bold bg-[#065F46] text-white truncate"
                        >
                          {new Date(s.scheduled_at).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          • {s.student_name || s.title}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
          <div className="min-w-[640px]">
            <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs font-extrabold text-slate-500 dark:text-slate-400">
              {dayNames.map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>

            {loading ? (
              <div className="h-72 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ) : (
              <div className="grid grid-cols-7 gap-2">
                {calendarCells.map((cell, idx) => {
                  const list = cell.dateStr ? sessionsByDay.get(cell.dateStr) ?? [] : [];
                  const isToday =
                    cell.dateStr === new Date().toISOString().slice(0, 10);

                  return (
                    <div
                      key={idx}
                      className={`min-h-[104px] rounded-2xl border p-2 transition ${
                        cell.day === null
                          ? 'border-transparent bg-transparent'
                          : isToday
                          ? 'border-[#065F46] bg-emerald-50/40 dark:bg-emerald-950/20'
                          : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60'
                      }`}
                    >
                      {cell.day !== null && (
                        <>
                          <div className="flex items-center justify-between mb-1.5">
                            <span
                              className={`text-xs font-extrabold ${
                                isToday
                                  ? 'text-[#065F46] dark:text-emerald-400'
                                  : 'text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {cell.day}
                            </span>
                            {list.length > 0 && (
                              <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                {list.length}
                              </span>
                            )}
                          </div>
                          <div className="space-y-1">
                            {list.map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  setSelectedSession(s);
                                  setRescheduleDate('');
                                  setRescheduleNote('');
                                }}
                                className={`w-full text-start rounded-lg px-2 py-1 text-[11px] font-bold truncate transition ${
                                  s.payment_status === 'unpaid'
                                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200'
                                    : s.session_status === 'running'
                                    ? 'bg-[#166534] text-white'
                                    : s.session_status === 'completed'
                                    ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                    : 'bg-[#065F46] text-white'
                                }`}
                              >
                                {new Date(s.scheduled_at).toLocaleTimeString(
                                  isAr ? 'ar-EG' : 'en-US',
                                  { hour: '2-digit', minute: '2-digit' }
                                )}{' '}
                                • {s.student_name || s.title}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          )}
        </Card>
      </div>

      {selectedSession && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <Card className="w-full max-w-lg overflow-hidden">
            <div className="relative h-36 bg-[#042F24]">
              <img
                src="/banners/banner-class-modal.jpg"
                alt=""
                className="w-full h-full object-cover opacity-75"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <button
                type="button"
                onClick={() => setSelectedSession(null)}
                className="absolute top-3 end-3 p-1.5 rounded-full bg-black/40 text-white hover:bg-black/60"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-3 start-4 end-4 text-white">
                <div className="text-[11px] font-bold text-amber-300">
                  {isAr ? 'أكاديمية أَلْوَاح' : 'Alwah Academy'} • #{selectedSession.id}
                </div>
                <h3 className="text-lg font-extrabold leading-tight mt-0.5">
                  {selectedSession.title}
                </h3>
                <p className="text-xs text-slate-200 mt-0.5">
                  {selectedSession.student_name
                    ? `${isAr ? 'الطالب' : 'Student'}: ${selectedSession.student_name}`
                    : `${isAr ? 'المعلم' : 'Teacher'}: ${selectedSession.teacher_name ?? '—'}`}
                </p>
              </div>
            </div>
            <div className="p-6 space-y-4">

            <div className="flex flex-wrap gap-2">
              <Badge variant="emerald">
                <Clock className="w-3 h-3 inline me-1" />
                {selectedSession.duration_minutes} {isAr ? 'دقيقة' : 'min'}
              </Badge>
              {selectedSession.payment_status === 'unpaid' && (
                <Badge variant="red">
                  {isAr ? 'تنبيه: اشتراك الشهر غير مدفوع' : 'Warning: Monthly Fee Unpaid'}
                </Badge>
              )}
              {selectedSession.payment_status === 'paid' && (
                <Badge variant="emerald">{isAr ? 'الاشتراك مسدد' : 'Paid'}</Badge>
              )}
              {selectedSession.payment_status === 'exempt' && (
                <Badge variant="gold">{isAr ? 'طالب معفى' : 'Fee Exempt'}</Badge>
              )}
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 text-xs space-y-1">
              <div>
                <strong>{isAr ? 'الموعد:' : 'Scheduled:'}</strong>{' '}
                {new Date(selectedSession.scheduled_at).toLocaleString(isAr ? 'ar-EG' : 'en-US')}
              </div>
              {selectedSession.student_timezone && (
                <div>
                  <strong>{isAr ? 'توقيت الطالب:' : 'Student Timezone:'}</strong>{' '}
                  {selectedSession.student_timezone}
                </div>
              )}
              {selectedSession.reschedule_note && (
                <div className="text-amber-700 dark:text-amber-300">
                  <strong>{isAr ? 'ملاحظة التأجيل:' : 'Reschedule Note:'}</strong>{' '}
                  {selectedSession.reschedule_note}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Link to={`/session/${selectedSession.room_slug}`} className="flex-1">
                <Button className="w-full text-xs">
                  <Video className="w-4 h-4" />
                  <span>{isAr ? 'دخول غرفة الحصة' : 'Join Session'}</span>
                </Button>
              </Link>
              {(user?.role === 'teacher' || user?.role === 'admin') && (
                <Link to="/teacher/recitation" className="flex-1">
                  <Button variant="secondary" className="w-full text-xs">
                    {isAr ? 'تسجيل تقرير التسميع' : 'Class Report'}
                  </Button>
                </Link>
              )}
            </div>

            <form onSubmit={handleReschedule} className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 text-amber-500" />
                <span>{isAr ? 'تعديل أو طلب تأجيل الموعد' : 'Reschedule Session'}</span>
              </div>
              <Input
                label={isAr ? 'الموعد الجديد' : 'New Date & Time'}
                type="datetime-local"
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
              />
              <Input
                label={isAr ? 'ملاحظة' : 'Note'}
                value={rescheduleNote}
                onChange={(e) => setRescheduleNote(e.target.value)}
              />
              <Button type="submit" variant="secondary" disabled={savingReschedule} className="w-full text-xs">
                {savingReschedule
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : isAr
                  ? 'حفظ / إرسال طلب التأجيل'
                  : 'Save Reschedule'}
              </Button>
            </form>
            </div>
          </Card>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {isAr ? 'جدولة حصة جديدة' : 'Schedule New Class'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSession} className="space-y-3">
              <Input
                label={isAr ? 'عنوان الحصة' : 'Class Title'}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={isAr ? 'مثال: تسميع سورة الزمر' : 'e.g. Surah Az-Zumar Recitation'}
                required
              />
              {user?.role === 'admin' && teachers.length > 0 && (
                <Select
                  label={isAr ? 'المعلم المسؤول (افتراضياً أنت)' : 'Teacher (Default: You)'}
                  value={newTeacherId}
                  onChange={(e) => setNewTeacherId(e.target.value)}
                >
                  <option value="">{isAr ? `${user.name} (أنا)` : `${user.name} (Me)`}</option>
                  {teachers
                    .filter((t) => t.id !== user.id)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}{t.role === 'admin' ? (isAr ? ' (المدير)' : ' (Admin)') : ''}
                      </option>
                    ))}
                </Select>
              )}
              <Select
                label={isAr ? 'الطالب (اختياري)' : 'Student (Optional)'}
                value={newStudentId}
                onChange={(e) => setNewStudentId(e.target.value)}
              >
                <option value="">{isAr ? 'حصة عامة / حلقة جماعية' : 'Group Session'}</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.student_code})
                  </option>
                ))}
              </Select>
              <Input
                label={isAr ? 'التاريخ والوقت' : 'Date & Time'}
                type="datetime-local"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                required
              />
              <Input
                label={isAr ? 'المدة (بالدقائق)' : 'Duration (minutes)'}
                type="number"
                value={newDuration}
                onChange={(e) => setNewDuration(e.target.value)}
                min={15}
                max={180}
              />
              <Select
                label={isAr ? 'التكرار' : 'Repeat'}
                value={newRepeatDays}
                onChange={(e) => setNewRepeatDays(e.target.value)}
              >
                <option value="1">{isAr ? 'مرة واحدة فقط' : 'Once'}</option>
                <option value="7">{isAr ? 'يومياً لمدة أسبوع (7 أيام)' : 'Daily for 7 days'}</option>
                <option value="30">{isAr ? 'يومياً لمدة شهر (30 يوماً)' : 'Daily for 30 days'}</option>
                <option value="90">{isAr ? 'يومياً لمدة 3 أشهر (90 يوماً)' : 'Daily for 90 days'}</option>
              </Select>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowCreateModal(false)}>
                  {isAr ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button type="submit" disabled={creating}>
                  {creating ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ الحصة' : 'Save'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
