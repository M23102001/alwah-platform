import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Video } from 'lucide-react';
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
          <Card className="p-10 text-center text-slate-500">
            {isAr ? 'لا توجد حلقات مجدولة حالياً' : 'No scheduled sessions right now'}
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sessions.map((s) => (
              <Card key={s.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-lg text-slate-900 dark:text-white">{s.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {isAr ? 'المعلم' : 'Teacher'}: {s.teacher_name ?? (isAr ? 'غير محدد' : 'Unassigned')} •{' '}
                      {s.scheduled_at.replace('T', ' ')}
                    </p>
                  </div>
                  <Badge variant={s.is_active ? 'emerald' : 'slate'}>
                    {s.is_active ? (isAr ? 'مباشر الآن' : 'Live Now') : isAr ? 'منتهية' : 'Ended'}
                  </Badge>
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
