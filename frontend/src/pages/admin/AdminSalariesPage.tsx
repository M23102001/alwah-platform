import { useEffect, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { adminApi } from '../../services/admin.api';
import type { AdminUserRow, SalaryRecord } from '../../types';

export function AdminSalariesPage() {
  const { showToast } = useToast();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [salaries, setSalaries] = useState<SalaryRecord[]>([]);
  const [staff, setStaff] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [userId, setUserId] = useState('');
  const [baseSalary, setBaseSalary] = useState('');
  const [bonuses, setBonuses] = useState('0');
  const [deductions, setDeductions] = useState('0');

  const load = () => {
    setLoading(true);
    Promise.all([adminApi.listSalaries(month), adminApi.listUsers()])
      .then(([sRes, uRes]) => {
        setSalaries(sRes.salaries);
        const staffList = uRes.users.filter((u) => u.role === 'teacher' || u.role === 'admin');
        setStaff(staffList);
        if (!userId && staffList[0]) setUserId(String(staffList[0].id));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [month]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createSalary({
        user_id: Number(userId),
        base_salary: Number(baseSalary),
        bonuses: Number(bonuses) || 0,
        deductions: Number(deductions) || 0,
        month,
        paid_status: 'pending',
      });
      showToast('تم إضافة كشف الراتب');
      setBaseSalary('');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر الإضافة', 'error');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">رواتب المعلمين والموظفين</h1>
            <p className="text-sm text-slate-500">إدارة الرواتب الأساسية والمكافآت والخصومات</p>
          </div>
          <Input label="الشهر" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>

        <Card className="p-5">
          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <Select label="الموظف" value={userId} onChange={(e) => setUserId(e.target.value)} required>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Input label="الراتب الأساسي" type="number" value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} required />
            <Input label="المكافآت" type="number" value={bonuses} onChange={(e) => setBonuses(e.target.value)} />
            <Input label="الخصومات" type="number" value={deductions} onChange={(e) => setDeductions(e.target.value)} />
            <Button type="submit">
              <Plus className="w-4 h-4" />
              إضافة راتب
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
                    <th className="py-3 px-4 font-bold">الموظف</th>
                    <th className="py-3 px-4 font-bold">الأساسي</th>
                    <th className="py-3 px-4 font-bold">المكافآت</th>
                    <th className="py-3 px-4 font-bold">الخصومات</th>
                    <th className="py-3 px-4 font-bold">الصافي</th>
                    <th className="py-3 px-4 font-bold">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {salaries.map((s) => {
                    const net = s.base_salary + s.bonuses - s.deductions;
                    return (
                      <tr key={s.id}>
                        <td className="py-3 px-4 font-bold">{s.staff_name}</td>
                        <td className="py-3 px-4">{s.base_salary.toLocaleString()}</td>
                        <td className="py-3 px-4 text-emerald-700">+{s.bonuses.toLocaleString()}</td>
                        <td className="py-3 px-4 text-red-600">-{s.deductions.toLocaleString()}</td>
                        <td className="py-3 px-4 font-extrabold">{net.toLocaleString()} ج.م</td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            className="cursor-pointer"
                            onClick={async () => {
                              const next = s.paid_status === 'paid' ? 'pending' : 'paid';
                              await adminApi.updateSalary(s.id, { paid_status: next });
                              showToast('تم تحديث حالة الصرف');
                              load();
                            }}
                          >
                            <Badge variant={s.paid_status === 'paid' ? 'emerald' : 'gold'}>
                              {s.paid_status === 'paid' ? 'تم الصرف' : 'قيد الانتظار'}
                            </Badge>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
