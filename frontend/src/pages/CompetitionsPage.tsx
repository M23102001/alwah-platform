import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, Gift, Plus, Trash2, Trophy } from 'lucide-react';
import { Badge, Button, Card, Input, Skeleton } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { apiRequest } from '../services/api';

interface CompetitionItem {
  id: number;
  title: string;
  description: string;
  level: string;
  prize: string;
  deadline: string;
  is_active: number;
}

export function CompetitionsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<CompetitionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [level, setLevel] = useState('');
  const [prize, setPrize] = useState('');
  const [deadline, setDeadline] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const load = () => {
    setLoading(true);
    apiRequest<{ competitions: CompetitionItem[] }>('/api/competitions')
      .then((res) => setItems(res.competitions))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await apiRequest('/api/competitions', {
        method: 'POST',
        body: JSON.stringify({ title, level, prize, deadline, description }),
      });
      showToast('تمت إضافة المسابقة بنجاح');
      setTitle('');
      setLevel('');
      setPrize('');
      setDescription('');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إضافة المسابقة', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Trophy className="w-6 h-6 text-[#D97706]" />
            المسابقات القرآنية والجوائز
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            مسابقات دورية لتحفيز طلاب الحضانة والكُتّاب والمقرأة على الإتقان
          </p>
        </div>

        {user?.role === 'admin' && (
          <Card className="p-5">
            <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
              <Input label="عنوان المسابقة" placeholder="مسابقة جزء عم الكبرى" value={title} onChange={(e) => setTitle(e.target.value)} required />
              <Input label="الفئة / المستوى" placeholder="الحضانة / الكُتّاب / المتقدمين" value={level} onChange={(e) => setLevel(e.target.value)} required />
              <Input label="الجائزة" placeholder="شهادة تقدير + جائزة مالية" value={prize} onChange={(e) => setPrize(e.target.value)} required />
              <Input label="آخر موعد" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} required />
              <div className="sm:col-span-2 lg:col-span-3">
                <Input label="التفاصيل والشروط" placeholder="حفظ وإتقان المقرر بالتجويد..." value={description} onChange={(e) => setDescription(e.target.value)} required />
              </div>
              <Button type="submit" disabled={creating} className="alwah-shimmer-btn">
                <Plus className="w-4 h-4" />
                {creating ? 'جاري الإضافة...' : 'إضافة مسابقة'}
              </Button>
            </form>
          </Card>
        )}

        {loading ? (
          <Skeleton className="h-48 w-full" />
        ) : items.length === 0 ? (
          <Card className="p-10 text-center text-slate-500">لا توجد مسابقات مضافة حالياً</Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => (
              <Card key={item.id} className="p-5 flex flex-col justify-between gap-4 border-amber-200/80 dark:border-amber-900/50">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="gold">{item.level}</Badge>
                    {user?.role === 'admin' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          await apiRequest(`/api/competitions/${item.id}`, { method: 'DELETE' });
                          showToast('تم حذف المسابقة');
                          load();
                        }}
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </Button>
                    )}
                  </div>
                  <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{item.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-6">{item.description}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-[#065F46] dark:text-emerald-400">
                    <Gift className="w-4 h-4" />
                    <span>الجائزة: {item.prize}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-500">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>الموعد النهائي: {item.deadline}</span>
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
