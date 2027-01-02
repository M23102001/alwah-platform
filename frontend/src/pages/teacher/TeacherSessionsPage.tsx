import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Check, Plus, Share2, UserPlus, Video, Wifi, X } from 'lucide-react';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { sessionApi } from '../../services/session.api';
import { teacherApi } from '../../services/teacher.api';
import type { OnlineSession, TeacherStudent } from '../../types';

const TYPE_LABEL: Record<OnlineSession['type'], string> = {
  class: 'حلقة تحفيظ',
  maqraa: 'مقرأة',
  lesson: 'درس علمي',
};

export function TeacherSessionsPage() {
  const { showToast } = useToast();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const formatWhen = (iso: string) =>
    new Date(iso).toLocaleString(isAr ? 'ar-EG' : 'en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  const [sessions, setSessions] = useState<OnlineSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [scheduledAt, setScheduledAt] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  });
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
          <h1 className="text-2xl font-extrabold text-[#0F1B17] dark:text-[#F3F1EA]">إدارة الحلقات والمقرأة أونلاين</h1>
          <p className="text-sm text-[#5E6D67] dark:text-[#8FA39B]">أنشئ جلسة بث مباشر وابدأ الحلقة فوراً داخل المنصة</p>
        </div>

        <Card className="p-5">
          <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 items-end">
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
              <Card key={s.id} className="p-5 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3
                      className="line-clamp-2 break-words font-bold text-[#0F1B17] dark:text-[#F3F1EA]"
                      title={s.title}
                    >
                      {s.title}
                    </h3>
                    <p className="mt-1.5 flex items-start gap-1.5 text-xs text-[#5E6D67] dark:text-[#8FA39B]">
                      <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span className="min-w-0 break-words tabular-nums">
                        {formatWhen(s.scheduled_at)} • {TYPE_LABEL[s.type] ?? s.type}
                        {s.teacher_name ? ` • ${s.teacher_name}` : ''}
                      </span>
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Badge variant={s.is_active ? 'emerald' : 'slate'}>
                      {s.is_active ? 'نشطة' : 'مغلقة'}
                    </Badge>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        s.transport === 'moq'
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-500/12 text-slate-600 dark:text-slate-300'
                      }`}
                      title={
                        s.transport === 'moq'
                          ? 'الحلقة تُبث عبر مرحّل MoQ (QUIC/WebTransport)'
                          : 'الحلقة تعمل على شبكة WebRTC'
                      }
                    >
                      <Wifi className="h-3 w-3" />
                      {s.transport === 'moq' ? 'MoQ' : 'WebRTC'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-black/5 pt-3 dark:border-white/10">
                  <Link to={`/session/${s.room_slug}`} className="min-w-[140px] flex-1">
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
                  <Button variant="secondary" size="sm" onClick={() => handleToggle(s)}>
                    {s.is_active ? 'إغلاق' : 'تفعيل'}
                  </Button>
                </div>
              </Card>
            ))}

            {sessions.length === 0 && (
              <Card className="p-8 text-center text-sm text-[#5E6D67] dark:text-[#8FA39B] md:col-span-2">
                لا توجد حلقات بعد — أنشئ غرفة من الأعلى وابدأ البث فوراً.
              </Card>
            )}
          </div>
        )}
      </div>

      {inviteSession && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-black/5 pb-3 dark:border-white/10">
              <div>
                <h3 className="font-extrabold text-base text-[#0F1B17] dark:text-[#F3F1EA]">
                  دعوة طلاب إلى: {inviteSession.title}
                </h3>
                <p className="text-xs text-[#5E6D67] dark:text-[#8FA39B]">ستظهر الحلقة للطلاب المدعوين فقط وتصلهم رسالة دعوة</p>
              </div>
              <button
                type="button"
                onClick={() => setInviteSession(null)}
                className="shrink-0 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-1.5">
              {allStudents.map((st) => {
                const checked = selectedStudentIds.includes(st.id);
                return (
                  <label
                    key={st.id}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-black/10 p-2 text-xs hover:bg-black/5 dark:border-white/10 dark:hover:bg-white/5"
                  >
                    <span className="truncate font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
                      {st.name} ({st.student_code})
                    </span>
                    <input
                      type="checkbox"
                      className="h-4 w-4 shrink-0 accent-[#065F46] dark:accent-[#0D7A5B]"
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
