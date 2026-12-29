import { useEffect, useState } from 'react';
import { Award, BookOpen, Calendar, Plus, Users } from 'lucide-react';
import { Badge, Button, Card, Input } from '../components/ui';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { apiRequest } from '../services/api';

interface ChildReport {
  id: number;
  name: string;
  student_code: string;
  current_surah: number;
  current_surah_name: string | null;
  class_name: string | null;
  teacher_name: string | null;
  attendance_mode: string;
  branch: string;
  recent_recitations: Array<{
    id: number;
    recitation_date: string;
    section_type: string;
    grade: string;
    notes: string | null;
    surah_name: string | null;
    from_ayah: number;
    to_ayah: number;
  }>;
  upcoming_sessions: Array<{
    id: number;
    title: string;
    scheduled_at: string;
    duration_minutes: number;
  }>;
  certificates: Array<{
    id: number;
    title: string;
    issued_at: string;
  }>;
}

export function ParentDashboardPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [children, setChildren] = useState<ChildReport[]>([]);
  const [code, setCode] = useState('');
  const [linking, setLinking] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const loadChildren = () => {
    apiRequest<{ children: ChildReport[] }>('/api/parent/children')
      .then((r) => setChildren(r.children))
      .catch(() => {});
  };

  useEffect(() => {
    loadChildren();
  }, []);

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setLinking(true);
    setErr(null);
    try {
      await apiRequest('/api/parent/link-child', {
        method: 'POST',
        body: JSON.stringify({ student_code: code.trim() }),
      });
      setCode('');
      loadChildren();
    } catch (e) {
      setErr(e instanceof Error ? e.message : isAr ? 'تعذر ربط الطالب' : 'Failed to link student');
    } finally {
      setLinking(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-6 h-6 text-[#065F46] dark:text-amber-400" />
              <span>{isAr ? 'بوابة ولي الأمر' : 'Parent Portal'}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isAr
                ? 'متابعة حضور الأبناء وحفظهم وتقارير المعلم ومواعيد الحصص والإجازات'
                : 'Track your children’s attendance, Quran memorization, reports, and schedules'}
            </p>
          </div>
        </div>

        <Card className="p-5">
          <form onSubmit={handleLink} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[220px]">
              <Input
                label={isAr ? 'ربط ابن جديد بكود الطالب أو الكود العائلي' : 'Link Child by Student / Family Code'}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="ALW-..."
              />
            </div>
            <Button type="submit" disabled={linking}>
              <Plus className="w-4 h-4" />
              <span>{linking ? (isAr ? 'جاري الربط...' : 'Linking...') : isAr ? 'ربط الطالب' : 'Link Student'}</span>
            </Button>
          </form>
          {err && <p className="text-xs font-bold text-rose-600 mt-2">{err}</p>}
        </Card>

        {children.length === 0 ? (
          <Card className="p-8 text-center text-sm text-slate-500">
            {isAr ? 'لم يتم ربط أبناء بحسابك بعد. أدخل كود الطالب بالأعلى للمتابعة.' : 'No linked children yet.'}
          </Card>
        ) : (
          <div className="space-y-5">
            {children.map((ch) => (
              <Card key={ch.id} className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">{ch.name}</h2>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {ch.student_code} • {ch.class_name ?? '—'} • {isAr ? 'المعلم:' : 'Teacher:'} {ch.teacher_name ?? '—'}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="emerald">{ch.current_surah_name ?? `سورة ${ch.current_surah}`}</Badge>
                    <Badge variant="gold">{ch.attendance_mode === 'online' ? 'أونلاين' : 'حضوري'}</Badge>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <div className="font-bold text-xs text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-[#065F46]" />
                      <span>{isAr ? 'آخر التسميعات والتقارير' : 'Recent Recitations'}</span>
                    </div>
                    {ch.recent_recitations.length === 0 ? (
                      <p className="text-xs text-slate-400">{isAr ? 'لا يوجد تسميع مسجل بعد' : 'None yet'}</p>
                    ) : (
                      ch.recent_recitations.slice(0, 4).map((r) => (
                        <div key={r.id} className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-2.5 text-xs">
                          <div className="font-bold flex justify-between">
                            <span>{r.surah_name} ({r.from_ayah}-{r.to_ayah})</span>
                            <Badge variant="emerald">{r.grade}</Badge>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{r.recitation_date} • {r.section_type}</div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="font-bold text-xs text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-emerald-600" />
                      <span>{isAr ? 'المواعيد والحصص القادمة' : 'Upcoming Classes'}</span>
                    </div>
                    {ch.upcoming_sessions.length === 0 ? (
                      <p className="text-xs text-slate-400">{isAr ? 'لا توجد حصص مجدولة' : 'None scheduled'}</p>
                    ) : (
                      ch.upcoming_sessions.map((s) => (
                        <div key={s.id} className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-2.5 text-xs">
                          <div className="font-bold">{s.title}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {new Date(s.scheduled_at).toLocaleString(isAr ? 'ar-EG' : 'en-US')}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="font-bold text-xs text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-amber-500" />
                      <span>{isAr ? 'الشهادات والإنجازات' : 'Certificates'}</span>
                    </div>
                    {ch.certificates.length === 0 ? (
                      <p className="text-xs text-slate-400">{isAr ? 'لا توجد شهادات بعد' : 'None yet'}</p>
                    ) : (
                      ch.certificates.map((c) => (
                        <div key={c.id} className="rounded-xl bg-amber-50/60 dark:bg-amber-950/20 p-2.5 text-xs font-bold">
                          {c.title}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
