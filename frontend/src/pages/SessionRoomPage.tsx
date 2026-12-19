import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Video } from 'lucide-react';
import { JitsiMeeting } from '../components/JitsiMeeting';
import { Badge, Button, Card, Skeleton } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { sessionApi } from '../services/session.api';
import type { OnlineSession } from '../types';

export function SessionRoomPage() {
  const { roomSlug } = useParams<{ roomSlug: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [session, setSession] = useState<OnlineSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!roomSlug) return;
    sessionApi
      .getBySlug(roomSlug)
      .then((res) => setSession(res.session))
      .catch((err) => setError(err instanceof Error ? err.message : 'تعذر تحميل الجلسة'))
      .finally(() => setLoading(false));
  }, [roomSlug]);

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button variant="secondary" size="sm" onClick={() => navigate(-1)}>
              <ArrowRight className="w-4 h-4" />
              رجوع
            </Button>
            {session && (
              <div>
                <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                  <Video className="w-5 h-5 text-[#065F46]" />
                  {session.title}
                </h1>
                <p className="text-xs text-slate-500">
                  المعلم: {session.teacher_name ?? 'غير محدد'}
                </p>
              </div>
            )}
          </div>
          {session && (
            <Badge variant={session.is_active ? 'emerald' : 'slate'}>
              {session.is_active ? 'بث مباشر نشط' : 'منتهية'}
            </Badge>
          )}
        </div>

        {loading ? (
          <Skeleton className="h-[500px] w-full" />
        ) : error ? (
          <Card className="p-8 text-center text-red-600 font-semibold">{error}</Card>
        ) : session && user ? (
          <JitsiMeeting roomSlug={session.room_slug} displayName={user.name} />
        ) : null}
      </div>
    </DashboardLayout>
  );
}
