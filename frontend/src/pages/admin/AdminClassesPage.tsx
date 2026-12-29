import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { adminApi } from '../../services/admin.api';
import type { AdminClassRow, AdminUserRow } from '../../types';

export function AdminClassesPage() {
  const { showToast } = useToast();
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

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">إدارة الحلقات</h1>
          <p className="text-sm text-slate-500">توزيع المعلمين ومواعيد الحلقات</p>
        </div>

        <Card className="p-5">
          <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <Input label="اسم الحلقة" value={name} onChange={(e) => setName(e.target.value)} required />
            <Select label="المعلم المسؤول" value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
              <option value="">— غير محدد —</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}{t.role === 'admin' ? ' (المدير)' : ''}
                </option>
              ))}
            </Select>
            <Input label="الموعد" placeholder="كل يوم عدا الخميس والجمعة (10 ص - 4 م)" value={schedule} onChange={(e) => setSchedule(e.target.value)} required />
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
                  <h3 className="font-bold text-lg text-slate-900">{c.name}</h3>
                  <p className="text-sm text-[#065F46] font-semibold mt-1">
                    المعلم: {c.teacher_name ?? 'غير معين'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">{c.schedule}</p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                  <span className="font-bold text-slate-700">عدد الطلاب: {c.students_count}</span>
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
      </div>
    </DashboardLayout>
  );
}
