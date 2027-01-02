import { useEffect, useState, type FormEvent } from 'react';
import { BookOpen, Plus, Trash2, Video } from 'lucide-react';
import { Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { OnlineSessionsPanel } from '../../components/OnlineSessionsPanel';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { adminApi } from '../../services/admin.api';
import type { AdminClassRow, AdminUserRow } from '../../types';

type Tab = 'classes' | 'online';

export function AdminClassesPage() {
  const { showToast } = useToast();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<Tab>('classes');
  const [classes, setClasses] = useState<AdminClassRow[]>([]);
  const [teachers, setTeachers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [schedule, setSchedule] = useState('');
  const [creating, setCreating] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([adminApi.listClasses(), adminApi.listUsers('teacher'), adminApi.listUsers('admin')])
      .then(([cRes, tRes, aRes]) => {
        setClasses(cRes.classes);
        setTeachers([...aRes.users, ...tRes.users]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await adminApi.createClass({
        name,
        teacher_id: teacherId ? Number(teacherId) : null,
        schedule,
      });
      showToast('تم إنشاء الحلقة بنجاح');
      setName('');
      setSchedule('');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إنشاء الحلقة', 'error');
    } finally {
      setCreating(false);
    }
  };

  const tabs: Array<{ id: Tab; icon: typeof BookOpen; ar: string; en: string }> = [
    { id: 'classes', icon: BookOpen, ar: 'الحلقات الدراسية', en: 'Class groups' },
    { id: 'online', icon: Video, ar: 'الحلقات أونلاين', en: 'Online sessions' },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0F1B17] dark:text-[#F3F1EA]">إدارة الحلقات</h1>
          <p className="text-sm text-[#5E6D67] dark:text-[#8FA39B]">
            توزيع المعلمين ومواعيد الحلقات، وإنشاء غرف البث المباشر
          </p>
        </div>

        <nav
          className="grid grid-cols-2 gap-1 rounded-2xl border border-black/8 bg-white/70 p-1 backdrop-blur dark:border-emerald-200/12 dark:bg-[#0B1713]/80"
          aria-label={isAr ? 'أقسام إدارة الحلقات' : 'Class management sections'}
        >
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'bg-[#065F46] text-white shadow-sm dark:bg-[#0D7A5B]'
                    : 'text-[#3C4B45] hover:bg-black/5 dark:text-[#B8C7C0] dark:hover:bg-white/5'
                }`}
              >
                <Icon className="h-4 w-4" />
                {isAr ? t.ar : t.en}
              </button>
            );
          })}
        </nav>

        {tab === 'online' ? (
          <OnlineSessionsPanel />
        ) : (
          <>
            <Card className="p-5">
              <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <Input label="اسم الحلقة" value={name} onChange={(e) => setName(e.target.value)} required />
                <Select label="المعلم المسؤول" value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
                  <option value="">— غير محدد —</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.role === 'admin' ? ' (المدير)' : ''}
                    </option>
                  ))}
                </Select>
                <Input
                  label="الموعد"
                  placeholder="كل يوم عدا الخميس والجمعة (10 ص - 4 م)"
                  value={schedule}
                  onChange={(e) => setSchedule(e.target.value)}
                  required
                />
                <Button type="submit" disabled={creating}>
                  <Plus className="w-4 h-4" />
                  إضافة حلقة
                </Button>
              </form>
            </Card>

            {loading ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {classes.map((c) => (
                  <Card key={c.id} className="p-5 flex flex-col justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-lg text-[#0F1B17] dark:text-[#F3F1EA]">{c.name}</h3>
                      <p className="text-sm text-[#065F46] dark:text-emerald-300 font-semibold mt-1">
                        المعلم: {c.teacher_name ?? 'غير معين'}
                      </p>
                      <p className="text-xs text-[#5E6D67] dark:text-[#8FA39B] mt-1">{c.schedule}</p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-black/5 dark:border-white/10 text-xs">
                      <span className="font-bold text-[#3C4B45] dark:text-[#B8C7C0]">
                        عدد الطلاب: {c.students_count}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          await adminApi.deleteClass(c.id);
                          showToast('تم حذف الحلقة');
                          load();
                        }}
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
