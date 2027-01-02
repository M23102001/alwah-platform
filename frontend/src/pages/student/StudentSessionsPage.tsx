import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Video, Wifi } from 'lucide-react';
import { Badge, Button, Card, Skeleton } from '../../components/ui';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { sessionApi } from '../../services/session.api';
import type { OnlineSession } from '../../types';

export function StudentSessionsPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const [sessions, setSessions] = useState<OnlineSession[]>([]);
  const [loading, setLoading] = useState(true);
  const formatWhen = (iso: string) =>
    new Date(iso).toLocaleString(isAr ? 'ar-EG' : 'en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });

  useEffect(() => {
    sessionApi
      .list()
      .then((res) => setSessions(res.sessions))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {isAr ? 'الحلقات والمقرأة المباشرة' : 'Live Sessions & Maqraa'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isAr ? 'انضم إلى حلقتك أونلاين مباشرة داخل المنصة' : 'Join your live online Quran session directly'}
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-48 w-full" />
        ) : sessions.length === 0 ? (
          <Card className="p-10 text-center text-slate-500 dark:text-slate-400">
            {isAr ? 'لا توجد حلقات مجدولة حالياً' : 'No scheduled sessions right now'}
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sessions.map((s) => (
              <Card key={s.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-2 break-words text-lg font-bold text-slate-900 dark:text-white">
                      {s.title}
                    </h3>
                    <p className="mt-1.5 flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span className="min-w-0 break-words tabular-nums">
                        {formatWhen(s.scheduled_at)} • {isAr ? 'المعلم' : 'Teacher'}:{' '}
                        {s.teacher_name ?? (isAr ? 'غير محدد' : 'Unassigned')}
                      </span>
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Badge variant={s.is_active ? 'emerald' : 'slate'}>
                      {s.is_active ? (isAr ? 'مباشر الآن' : 'Live Now') : isAr ? 'منتهية' : 'Ended'}
                    </Badge>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        s.transport === 'moq'
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-500/12 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Wifi className="h-3 w-3" />
                      {s.transport === 'moq' ? 'MoQ' : 'WebRTC'}
                    </span>
                  </div>
                </div>

                {s.is_active === 1 && (
                  <Link to={`/session/${s.room_slug}`}>
                    <Button className="w-full" variant="primary">
                      <Video className="w-4 h-4" />
                      {isAr ? 'دخول الحلقة الآن' : 'Join Session Now'}
                    </Button>
                  </Link>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
