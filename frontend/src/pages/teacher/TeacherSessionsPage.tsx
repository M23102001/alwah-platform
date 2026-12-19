import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Video } from 'lucide-react';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { sessionApi } from '../../services/session.api';
import type { OnlineSession } from '../../types';

export function TeacherSessionsPage() {
  const { showToast } = useToast();
  const [sessions, setSessions] = useState<OnlineSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [scheduledAt, setScheduledAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [type, setType] = useState<'class' | 'maqraa' | 'lesson'>('class');
  const [creating, setCreating] = useState(false);

  const load = () => {
    sessionApi
      .list()
      .then((res) => setSessions(res.sessions))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await sessionApi.create({ title, scheduled_at: scheduledAt, type });
      showToast('تم إنشاء الجلسة المباشرة بنجاح');
      setTitle('');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إنشاء الجلسة', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (session: OnlineSession) => {
    await sessionApi.toggleActive(session.id, session.is_active !== 1);
    showToast(session.is_active === 1 ? 'تم إغلاق الجلسة' : 'تم تفعيل الجلسة');
    load();
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">إدارة الحلقات والمقرأة أونلاين</h1>
          <p className="text-sm text-slate-500">أنشئ جلسة بث مباشر وابدأ الحلقة فوراً داخل المنصة</p>
        </div>

        <Card className="p-5">
          <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <Input
              label="عنوان الحلقة / الدرس"
              placeholder="مثال: حلقة تصحيح التلاوة"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <Input
              label="الموعد"
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              required
            />
            <Select
              label="النوع"
              value={type}
              onChange={(e) => setType(e.target.value as 'class' | 'maqraa' | 'lesson')}
            >
              <option value="class">حلقة تحفيظ</option>
              <option value="maqraa">مقرأة</option>
              <option value="lesson">درس علمي</option>
            </Select>
            <Button type="submit" disabled={creating}>
              <Plus className="w-4 h-4" />
              {creating ? 'جاري الإنشاء...' : 'إنشاء غرفة'}
            </Button>
          </form>
        </Card>

        {loading ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sessions.map((s) => (
              <Card key={s.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900">{s.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {s.scheduled_at.replace('T', ' ')} • {s.teacher_name}
                    </p>
                  </div>
                  <Badge variant={s.is_active ? 'emerald' : 'slate'}>
                    {s.is_active ? 'نشطة' : 'مغلقة'}
                  </Badge>
                </div>

                <div className="flex items-center gap-2">
                  <Link to={`/session/${s.room_slug}`} className="flex-1">
                    <Button className="w-full" size="sm">
                      <Video className="w-4 h-4" />
                      دخول الغرفة
                    </Button>
                  </Link>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleToggle(s)}
                  >
                    {s.is_active ? 'إغلاق' : 'تفعيل'}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
