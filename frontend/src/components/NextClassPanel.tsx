import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Clock,
  Globe,
  MessageSquare,
  RefreshCw,
  UserCircle2,
  Users,
  Video,
} from 'lucide-react';
import { Badge, Button, Card, Input } from './ui';
import { useAuth } from '../hooks/useAuth';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { portalApi, type PortalSession } from '../services/portal.api';

function getTimezoneDiffHours(tzA: string, tzB: string): string {
  try {
    const now = new Date();
    const fmt = (tz: string) => {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).formatToParts(now);
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value || 0);
      return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
    };
    const diffHours = Math.round(((fmt(tzB) - fmt(tzA)) / 3600000) * 10) / 10;
    if (diffHours === 0) return '0h';
    return diffHours > 0 ? `+${diffHours}h` : `${diffHours}h`;
  } catch {
    return '';
  }
}

function formatCountdown(scheduledAt: string, isAr: boolean): string {
  const diffMs = new Date(scheduledAt).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return '';
  if (diffMs <= 0) return isAr ? 'الآن / جارية' : 'Live / Starting now';
  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return isAr ? `${days} يوم و ${hours} ساعة` : `${days}d ${hours}h`;
  if (hours > 0) return isAr ? `${hours} ساعة و ${mins} دقيقة` : `${hours}h ${mins}m`;
  return isAr ? `${mins} دقيقة` : `${mins}m`;
}

export function NextClassPanel() {
  const { user } = useAuth();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [sessions, setSessions] = useState<PortalSession[]>([]);
  const [userTz, setUserTz] = useState('Africa/Cairo');
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [rescheduleTarget, setRescheduleTarget] = useState<PortalSession | null>(null);
  const [newTime, setNewTime] = useState('');
  const [note, setNote] = useState('');
  const [savingReschedule, setSavingReschedule] = useState(false);

  const loadCalendar = () => {
    portalApi
      .getCalendar()
      .then((res) => {
        setSessions(res.sessions);
        setUserTz(res.user_timezone || 'Africa/Cairo');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCalendar();
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const upcoming = sessions.filter(
    (s) => s.session_status !== 'completed' && s.session_status !== 'cancelled'
  );
  const nextSession = upcoming[0] ?? null;

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    setSavingReschedule(true);
    try {
      await portalApi.rescheduleSession(rescheduleTarget.id, {
        new_scheduled_at: newTime ? new Date(newTime).toISOString() : undefined,
        note,
      });
      setRescheduleTarget(null);
      setNewTime('');
      setNote('');
      loadCalendar();
    } finally {
      setSavingReschedule(false);
    }
  };

  const quickActions =
    user?.role === 'teacher' || user?.role === 'admin'
      ? [
          {
            to: '/calendar',
            label: isAr ? 'التقويم' : 'Calendar',
            icon: CalendarDays,
            color: 'bg-emerald-500/10 text-[#065F46] dark:text-emerald-300 ring-1 ring-emerald-500/20',
          },
          {
            to: '/teacher/students',
            label: isAr ? 'طلابي' : 'My Students',
            icon: Users,
            color: 'bg-[#C9A14A]/12 text-[#9A7220] dark:text-[#E6C574] ring-1 ring-[#C9A14A]/25',
          },
          {
            to: '/inbox',
            label: isAr ? 'صندوق الرسائل' : 'Inbox',
            icon: MessageSquare,
            color: 'bg-emerald-500/10 text-[#065F46] dark:text-emerald-300 ring-1 ring-emerald-500/20',
          },
          {
            to: '/profile',
            label: isAr ? 'ملفي الشخصي' : 'My Profile',
            icon: UserCircle2,
            color: 'bg-[#C9A14A]/12 text-[#9A7220] dark:text-[#E6C574] ring-1 ring-[#C9A14A]/25',
          },
        ]
      : [
          {
            to: '/calendar',
            label: isAr ? 'تقويم الحصص' : 'Calendar',
            icon: CalendarDays,
            color: 'bg-emerald-500/10 text-[#065F46] dark:text-emerald-300 ring-1 ring-emerald-500/20',
          },
          {
            to: '/student/schedule',
            label: isAr ? 'سجل التسميع' : 'Recitation Log',
            icon: Clock,
            color: 'bg-[#C9A14A]/12 text-[#9A7220] dark:text-[#E6C574] ring-1 ring-[#C9A14A]/25',
          },
          {
            to: '/inbox',
            label: isAr ? 'صندوق الرسائل' : 'Inbox',
            icon: MessageSquare,
            color: 'bg-emerald-500/10 text-[#065F46] dark:text-emerald-300 ring-1 ring-emerald-500/20',
          },
          {
            to: '/profile',
            label: isAr ? 'ملفي الشخصي' : 'My Profile',
            icon: UserCircle2,
            color: 'bg-[#C9A14A]/12 text-[#9A7220] dark:text-[#E6C574] ring-1 ring-[#C9A14A]/25',
          },
        ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 space-y-4">
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Video className="w-5 h-5 text-[#065F46] dark:text-emerald-400" />
              <span>{isAr ? 'الحصة القادمة' : 'Next Class'}</span>
            </h3>
            <Link
              to="/calendar"
              className="text-xs font-bold text-[#065F46] dark:text-emerald-400 hover:underline"
            >
              {isAr ? 'عرض التقويم الكامل ←' : 'Full Calendar →'}
            </Link>
          </div>

          {loading ? (
            <div className="h-28 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ) : !nextSession ? (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center space-y-2">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {isAr ? 'لا توجد حصص مجدولة قادمة حالياً.' : 'No upcoming scheduled classes right now.'}
              </p>
              <Link to="/calendar">
                <Button variant="secondary" className="text-xs mt-1">
                  {isAr ? 'فتح تقويم الحصص' : 'Open Calendar'}
                </Button>
              </Link>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#065F46]/25 dark:border-amber-400/30 bg-[#065F46]/[0.04] dark:bg-[#065F46]/15 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="emerald">
                      {isAr ? 'متبقي: ' : 'Starts in: '}
                      {formatCountdown(nextSession.scheduled_at, isAr)}
                    </Badge>
                    {nextSession.payment_status === 'unpaid' && (
                      <Badge variant="red">
                        {isAr ? 'اشتراك الشهر غير مسدد' : 'Subscription Unpaid'}
                      </Badge>
                    )}
                    {nextSession.reschedule_status === 'requested' && (
                      <Badge variant="gold">
                        {isAr ? 'طلب تأجيل قيد المراجعة' : 'Reschedule Requested'}
                      </Badge>
                    )}
                  </div>
                  <h4 className="text-lg font-extrabold text-slate-900 dark:text-white mt-2">
                    {nextSession.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {nextSession.student_name
                      ? `${isAr ? 'الطالب' : 'Student'}: ${nextSession.student_name}`
                      : `${isAr ? 'المعلم' : 'Teacher'}: ${nextSession.teacher_name ?? '—'}`}{' '}
                    • {nextSession.duration_minutes} {isAr ? 'دقيقة' : 'min'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link to={`/session/${nextSession.room_slug}`}>
                    <Button className="text-xs px-4 py-2">
                      {isAr ? 'دخول الحصة' : 'Join Class'}
                    </Button>
                  </Link>
                  <Button
                    variant="secondary"
                    className="text-xs px-3 py-2"
                    onClick={() => {
                      setRescheduleTarget(nextSession);
                      setNewTime('');
                      setNote('');
                    }}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تأجيل / تغيير' : 'Reschedule'}</span>
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-emerald-200/70 dark:border-emerald-800/40 text-xs">
                <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                  <Clock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>
                    {new Date(nextSession.scheduled_at).toLocaleString(isAr ? 'ar-EG' : 'en-US', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <Globe className="w-3.5 h-3.5 text-amber-500" />
                  <span>
                    {nextSession.student_timezone
                      ? `${isAr ? 'الوقت الآن بتوقيت الطالب' : "Time now in student's timezone"} (${
                          nextSession.student_timezone
                        }): ${new Date(nowTick).toLocaleTimeString('en-US', {
                          timeZone: nextSession.student_timezone,
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })} (${getTimezoneDiffHours(userTz, nextSession.student_timezone)})`
                      : `${isAr ? 'توقيتك' : 'Your TZ'}: ${userTz}`}
                  </span>
                </div>
              </div>
            </div>
          )}
        </Card>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.to}
                to={act.to}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col items-center justify-center gap-2 hover:shadow-md transition text-center"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${act.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  {act.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      <Card className="p-5 flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
            {isAr ? 'الحصص القادمة' : 'Upcoming Classes'}
          </h3>
          <Badge variant="gold">{upcoming.length}</Badge>
        </div>
        <div className="space-y-2.5 flex-1 overflow-y-auto max-h-64">
          {upcoming.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              {isAr ? 'لا توجد حصص أخرى مجدولة.' : 'No other scheduled sessions.'}
            </p>
          ) : (
            upcoming.slice(0, 5).map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
              >
                <div className="min-w-0">
                  <div className="font-bold text-xs text-slate-900 dark:text-white truncate">
                    {s.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {new Date(s.scheduled_at).toLocaleString(isAr ? 'ar-EG' : 'en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
                <Link
                  to={`/session/${s.room_slug}`}
                  className="shrink-0 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-[#065F46] dark:text-emerald-300 px-2.5 py-1 text-[11px] font-bold hover:bg-emerald-100 transition"
                >
                  {s.session_status === 'running'
                    ? isAr
                      ? 'جارية'
                      : 'Running'
                    : isAr
                    ? 'دخول'
                    : 'Join'}
                </Link>
              </div>
            ))
          )}
        </div>
      </Card>

      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {isAr ? 'طلب تغيير موعد الحصة' : 'Reschedule Class'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{rescheduleTarget.title}</p>
            <form onSubmit={handleReschedule} className="space-y-3">
              <Input
                label={isAr ? 'الموعد الجديد المقترح' : 'Proposed New Date & Time'}
                type="datetime-local"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
              />
              <Input
                label={isAr ? 'ملاحظة أو سبب التأجيل' : 'Note / Reason'}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={isAr ? 'مثال: ظرف طارئ، نقترح الساعة 6 مساءً' : 'Optional note...'}
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setRescheduleTarget(null)}
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button type="submit" disabled={savingReschedule}>
                  {savingReschedule
                    ? isAr
                      ? 'جاري الحفظ...'
                      : 'Saving...'
                    : isAr
                    ? 'تأكيد الطلب'
                    : 'Submit Request'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
