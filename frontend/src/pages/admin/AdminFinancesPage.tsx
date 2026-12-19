import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Printer, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { adminApi } from '../../services/admin.api';
import type { FinanceRecord } from '../../types';

export function AdminFinancesPage() {
  const { showToast } = useToast();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [typeFilter, setTypeFilter] = useState<'income' | 'expense' | ''>('');
  const [records, setRecords] = useState<FinanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [type, setType] = useState<'income' | 'expense'>('income');
  const [category, setCategory] = useState('اشتراكات');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const load = () => {
    setLoading(true);
    adminApi
      .listFinances({ month, type: typeFilter })
      .then((res) => setRecords(res.finances))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [month, typeFilter]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createFinance({
        type,
        category,
        amount: Number(amount),
        description: description || undefined,
        date,
      });
      showToast('تم تسجيل الحركة المالية');
      setAmount('');
      setDescription('');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر التسجيل', 'error');
    }
  };

  const totalIncome = records.filter((r) => r.type === 'income').reduce((a, b) => a + b.amount, 0);
  const totalExpense = records.filter((r) => r.type === 'expense').reduce((a, b) => a + b.amount, 0);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="print-only text-center border-b pb-4 mb-4">
          <h1 className="text-2xl font-extrabold">أكاديمية أَلْوَاح لتحفيظ القرآن الكريم — التقرير المالي</h1>
          <p className="text-sm text-slate-600 mt-1">الشهر: {month}</p>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 no-print">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">السجل المالي</h1>
            <p className="text-sm text-slate-500">الإيرادات والمصروفات الشهرية</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <Input label="الشهر" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            <Select label="النوع" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as 'income' | 'expense' | '')}>
              <option value="">الكل</option>
              <option value="income">إيرادات</option>
              <option value="expense">مصروفات</option>
            </Select>
            <Button variant="gold" onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              طباعة التقرير المالي
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4">
            <div className="text-xs text-slate-500">إجمالي الإيرادات</div>
            <div className="text-xl font-extrabold text-emerald-700 mt-1">{totalIncome.toLocaleString()} ج.م</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-slate-500">إجمالي المصروفات</div>
            <div className="text-xl font-extrabold text-red-600 mt-1">{totalExpense.toLocaleString()} ج.م</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-slate-500">الصافي</div>
            <div className="text-xl font-extrabold text-slate-900 mt-1">{(totalIncome - totalExpense).toLocaleString()} ج.م</div>
          </Card>
        </div>

        <Card className="p-5 no-print">
          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <Select label="النوع" value={type} onChange={(e) => setType(e.target.value as 'income' | 'expense')}>
              <option value="income">إيراد</option>
              <option value="expense">مصروف</option>
            </Select>
            <Input label="التصنيف" value={category} onChange={(e) => setCategory(e.target.value)} required />
            <Input label="المبلغ" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            <Input label="التاريخ" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            <Button type="submit">
              <Plus className="w-4 h-4" />
              تسجيل
            </Button>
          </form>
        </Card>

        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-6"><Skeleton className="h-40 w-full" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-bold">التاريخ</th>
                    <th className="py-3 px-4 font-bold">النوع</th>
                    <th className="py-3 px-4 font-bold">التصنيف</th>
                    <th className="py-3 px-4 font-bold">المبلغ</th>
                    <th className="py-3 px-4 font-bold no-print">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {records.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-4">{r.date}</td>
                      <td className="py-3 px-4">
                        <Badge variant={r.type === 'income' ? 'emerald' : 'red'}>
                          {r.type === 'income' ? 'إيراد' : 'مصروف'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 font-semibold">{r.category}</td>
                      <td className="py-3 px-4 font-bold">{r.amount.toLocaleString()} ج.م</td>
                      <td className="py-3 px-4 no-print">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={async () => {
                            await adminApi.deleteFinance(r.id);
                            showToast('تم الحذف');
                            load();
                          }}
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
