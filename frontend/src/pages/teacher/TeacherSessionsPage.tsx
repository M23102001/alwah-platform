import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus, Share2, UserPlus, Video, X } from 'lucide-react';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { sessionApi } from '../../services/session.api';
import { teacherApi } from '../../services/teacher.api';
import type { OnlineSession, TeacherStudent } from '../../types';

export function TeacherSessionsPage() {
  const { showToast } = useToast();
  const [sessions, setSessions] = useState<OnlineSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [scheduledAt, setScheduledAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [type, setType] = useState<'class' | 'maqraa' | 'lesson'>('class');
  const [creating, setCreating] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [inviteSession, setInviteSession] = useState<OnlineSession | null>(null);
  const [allStudents, setAllStudents] = useState<TeacherStudent[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([]);
  const [inviting, setInviting] = useState(false);

  const openInviteModal = async (s: OnlineSession) => {
    setInviteSession(s);
    setSelectedStudentIds([]);
    if (allStudents.length === 0) {
      const res = await teacherApi.listStudents().catch(() => ({ students: [] }));
      setAllStudents(res.students);
    }
  };

  const handleSendInvites = async () => {
    if (!inviteSession || selectedStudentIds.length === 0) return;
    setInviting(true);
    try {
      const res = await sessionApi.inviteStudents(inviteSession.room_slug, selectedStudentIds);
      showToast(`تم إرسال الدعوة لـ ${res.invited} طالب وتخصيص الحلقة لهم بنجاح`);
      setInviteSession(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إرسال الدعوة', 'error');
    } finally {
      setInviting(false);
    }
  };

  const copySessionLink = async (roomSlug: string) => {
    const url = `${window.location.origin}/session/${roomSlug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(roomSlug);
      showToast('تم نسخ رابط الحلقة — يمكنك إرساله لأي شخص للدخول مباشرة');
      window.setTimeout(() => setCopiedSlug((prev) => (prev === roomSlug ? null : prev)), 2500);
    } catch {
      showToast(url);
    }
  };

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

                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/session/${s.room_slug}`} className="flex-1 min-w-[120px]">
                    <Button className="w-full" size="sm">
                      <Video className="w-4 h-4" />
                      دخول الغرفة
                    </Button>
                  </Link>
                  <Button
                    variant="gold"
                    size="sm"
                    onClick={() => void copySessionLink(s.room_slug)}
                    title="نسخ رابط الحلقة لمشاركته مع أي شخص"
                  >
                    {copiedSlug === s.room_slug ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                    {copiedSlug === s.room_slug ? 'تم النسخ' : 'نسخ الرابط'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void openInviteModal(s)}
                    title="دعوة طلاب محددين وتخصيص الحلقة لهم"
                  >
                    <UserPlus className="w-4 h-4" />
                    دعوة طلاب
                  </Button>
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

      {inviteSession && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">دعوة طلاب إلى: {inviteSession.title}</h3>
                <p className="text-xs text-slate-500">ستظهر الحلقة للطلاب المدعوين فقط وتصلهم رسالة دعوة</p>
              </div>
              <button type="button" onClick={() => setInviteSession(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-1.5">
              {allStudents.map((st) => {
                const checked = selectedStudentIds.includes(st.id);
                return (
                  <label
                    key={st.id}
                    className="flex items-center justify-between p-2 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs"
                  >
                    <span className="font-bold text-slate-800">
                      {st.name} ({st.student_code})
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedStudentIds((prev) =>
                          checked ? prev.filter((id) => id !== st.id) : [...prev, st.id]
                        )
                      }
                    />
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setInviteSession(null)}>
                إلغاء
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={inviting || selectedStudentIds.length === 0}
                onClick={() => void handleSendInvites()}
              >
                {inviting ? 'جاري الإرسال...' : `إرسال دعوة (${selectedStudentIds.length})`}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
