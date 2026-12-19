import { useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import { StudentEditModal } from '../../components/StudentEditModal';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { adminApi } from '../../services/admin.api';
import type { AdminClassRow, AdminUserRow, UserRole } from '../../types';

export function AdminUsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [classes, setClasses] = useState<AdminClassRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [classId, setClassId] = useState<string>('');
  const [parentPhone, setParentPhone] = useState('');
  const [attendanceMode, setAttendanceMode] = useState<'offline' | 'online'>('offline');
  const [feeType, setFeeType] = useState<'paid' | 'exempt'>('paid');
  const [monthlyFee, setMonthlyFee] = useState('50');
  const [creating, setCreating] = useState(false);

  // Inline fee editing state
  const [editingFeeUserId, setEditingFeeUserId] = useState<number | null>(null);
  const [editingFeeValue, setEditingFeeValue] = useState('');
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);

  // Bulk add state
  const [bulkNamesText, setBulkNamesText] = useState('');
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkCreated, setBulkCreated] = useState<Array<{ name: string; student_code: string }>>([]);

  const load = () => {
    setLoading(true);
    Promise.all([adminApi.listUsers(), adminApi.listClasses()])
      .then(([uRes, cRes]) => {
        setUsers(uRes.users);
        setClasses(cRes.classes);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleModeChange = (nextMode: 'offline' | 'online') => {
    setAttendanceMode(nextMode);
    if (feeType === 'paid') {
      setMonthlyFee(nextMode === 'online' ? '200' : '50');
    }
  };

  const handleFeeTypeChange = (nextType: 'paid' | 'exempt') => {
    setFeeType(nextType);
    if (nextType === 'exempt') {
      setMonthlyFee('0');
    } else {
      setMonthlyFee(attendanceMode === 'online' ? '200' : '50');
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await adminApi.createUser({
        name,
        phone: phone.trim() || undefined,
        password: password.trim() || undefined,
        role,
        class_id: role === 'student' && classId ? Number(classId) : null,
        parent_phone: role === 'student' && parentPhone.trim() ? parentPhone.trim() : undefined,
        attendance_mode: role === 'student' ? attendanceMode : undefined,
        fee_type: role === 'student' ? feeType : undefined,
        monthly_fee: role === 'student' ? (feeType === 'exempt' ? 0 : Number(monthlyFee) || 0) : undefined,
      });
      showToast(
        res.student_code
          ? `تمت الإضافة! كود الدخول: ${res.student_code} (كلمة السر: 123456)`
          : 'تم إنشاء الحساب بنجاح'
      );
      setName('');
      setPhone('');
      setPassword('');
      setParentPhone('');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إنشاء المستخدم', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleBulkAdd = async (e: FormEvent) => {
    e.preventDefault();
    const names = bulkNamesText
      .split('\n')
      .map((n) => n.trim())
      .filter((n) => n.length >= 2);
    if (names.length === 0) {
      showToast('اكتب اسم طالب واحد على الأقل (كل اسم في سطر)', 'error');
      return;
    }

    setBulkLoading(true);
    try {
      const res = await adminApi.bulkStudents({
        names,
        class_id: classId ? Number(classId) : null,
        attendance_mode: attendanceMode,
        fee_type: feeType,
        monthly_fee: feeType === 'exempt' ? 0 : Number(monthlyFee) || 0,
      });
      setBulkCreated(res.students);
      setBulkNamesText('');
      showToast(`تمت إضافة ${res.students.length} طلاب بنجاح! كلمة السر الافتراضية للجميع: 123456`);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إضافة القائمة', 'error');
    } finally {
      setBulkLoading(false);
    }
  };

  const copyBulkList = async () => {
    const text = bulkCreated
      .map((s) => `${s.name} — كود الدخول: ${s.student_code} — كلمة السر: 123456`)
      .join('\n');
    await navigator.clipboard.writeText(text);
    showToast('تم نسخ قائمة الأكواد بنجاح');
  };

  const handleToggleActive = async (u: AdminUserRow) => {
    await adminApi.updateUser(u.id, { is_active: u.is_active !== 1 });
    showToast('تم تحديث حالة الحساب');
    load();
  };

  const handleToggleFeeType = async (u: AdminUserRow) => {
    if (u.role !== 'student') return;
    const nextType = u.fee_type === 'exempt' ? 'paid' : 'exempt';
    const nextFee = nextType === 'exempt' ? 0 : u.attendance_mode === 'online' ? 200 : 50;
    await adminApi.updateUser(u.id, { fee_type: nextType, monthly_fee: nextFee });
    showToast(nextType === 'exempt' ? 'تم تعيين الطالب كمعفي' : 'تم تفعيل الرسوم للطالب');
    load();
  };

  const handleToggleAttendance = async (u: AdminUserRow) => {
    if (u.role !== 'student') return;
    const nextMode = u.attendance_mode === 'online' ? 'offline' : 'online';
    const nextFee = u.fee_type === 'exempt' ? 0 : nextMode === 'online' ? 200 : 50;
    await adminApi.updateUser(u.id, { attendance_mode: nextMode, monthly_fee: nextFee });
    showToast(`تم التحويل إلى ${nextMode === 'online' ? 'أونلاين (200 ج.م/شهر)' : 'أوفلاين (50 ج.م/شهر)'}`);
    load();
  };

  const startEditFee = (u: AdminUserRow) => {
    setEditingFeeUserId(u.id);
    const current = u.fee_type === 'exempt' ? 0 : (u.monthly_fee ?? (u.attendance_mode === 'online' ? 200 : 50));
    setEditingFeeValue(String(current));
  };

  const saveEditFee = async (u: AdminUserRow) => {
    const parsed = Math.max(0, Number(editingFeeValue) || 0);
    await adminApi.updateUser(u.id, { fee_type: 'paid', monthly_fee: parsed });
    showToast('تم تحديث الرسوم الشهرية');
    setEditingFeeUserId(null);
    load();
  };

  const handleDelete = async (id: number) => {
    try {
      await adminApi.deleteUser(id);
      showToast('تم حذف المستخدم');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر الحذف', 'error');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            إدارة المستخدمين والطلاب
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            يمكنك إضافة الطلاب بالاسم فقط (بدون رقم هاتف أو ولي أمر) — يدخل الطالب بكوده + كلمة السر الموحدة <code className="font-bold">123456</code>
          </p>
        </div>

        {/* Bulk Add Card */}
        <Card className="p-5 border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/20 space-y-4">
          <div className="flex items-center gap-2 font-extrabold text-slate-900 dark:text-white">
            <Users className="w-5 h-5 text-[#065F46] dark:text-emerald-400" />
            <span>إضافة مجموعة طلاب دفعة واحدة (بالأسماء فقط — بدون أرقام هواتف)</span>
          </div>
          <form onSubmit={handleBulkAdd} className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <label className="lg:col-span-2 block space-y-1.5">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                اكتب أسماء الطلاب (كل اسم في سطر منفصل) — يأخذ الإعدادات المختارة بالأسفل (الفصل / أوفلاين أو أونلاين / الرسوم)
              </span>
              <textarea
                rows={4}
                placeholder={'أحمد محمد علي\nعمر خالد حسن\nمريم محمود سعيد'}
                value={bulkNamesText}
                onChange={(e) => setBulkNamesText(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#065F46] focus:outline-none"
              />
            </label>
            <div className="flex flex-col justify-end gap-2">
              <Button type="submit" disabled={bulkLoading} className="w-full alwah-shimmer-btn">
                <Plus className="w-4 h-4" />
                {bulkLoading ? 'جاري الإضافة...' : 'إضافة القائمة وتوليد الأكواد'}
              </Button>
            </div>
          </form>

          {bulkCreated.length > 0 && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  أكواد الدخول المولّدة (كلمة السر للجميع: 123456):
                </span>
                <Button size="sm" variant="secondary" onClick={copyBulkList}>
                  <Copy className="w-3.5 h-3.5" />
                  نسخ القائمة للواتساب
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                {bulkCreated.map((s) => (
                  <div key={s.student_code} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800 flex justify-between">
                    <span className="font-bold">{s.name}</span>
                    <span className="font-mono text-[#065F46] dark:text-emerald-400 font-bold">{s.student_code}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Single Add Card */}
        <Card className="p-5">
          <form
            onSubmit={handleCreate}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
          >
            <Input label="الاسم الكامل" value={name} onChange={(e) => setName(e.target.value)} required />
            <Input
              label={role === 'student' ? 'رقم الهاتف (اختياري للطالب)' : 'رقم الهاتف'}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required={role !== 'student'}
              dir="ltr"
            />
            <Input
              label={role === 'student' ? 'كلمة المرور (افتراضي 123456)' : 'كلمة المرور'}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required={role !== 'student'}
              dir="ltr"
            />
            <Select label="الدور" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
              <option value="student">طالب</option>
              <option value="teacher">معلم</option>
              <option value="admin">مدير</option>
            </Select>

            {role === 'student' && (
              <>
                <Select label="الفصل / الحلقة (اختياري)" value={classId} onChange={(e) => setClassId(e.target.value)}>
                  <option value="">— عام (يظهر للجميع) —</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Input label="هاتف ولي الأمر (اختياري)" value={parentPhone} onChange={(e) => setParentPhone(e.target.value)} dir="ltr" />
                <Select
                  label="نظام الحضور"
                  value={attendanceMode}
                  onChange={(e) => handleModeChange(e.target.value as 'offline' | 'online')}
                >
                  <option value="offline">أوفلاين بالمقر (50 ج.م / الشهر)</option>
                  <option value="online">أونلاين — 3 أيام/أسبوع (200 ج.م / الشهر)</option>
                </Select>
                <Select
                  label="حالة الرسوم"
                  value={feeType}
                  onChange={(e) => handleFeeTypeChange(e.target.value as 'paid' | 'exempt')}
                >
                  <option value="paid">مدفوع (برسوم)</option>
                  <option value="exempt">معفي من الرسوم</option>
                </Select>
                {feeType === 'paid' && (
                  <Input
                    label="المبلغ الشهري (ج.م)"
                    type="number"
                    min={0}
                    value={monthlyFee}
                    onChange={(e) => setMonthlyFee(e.target.value)}
                  />
                )}
              </>
            )}

            <Button type="submit" disabled={creating} className="alwah-shimmer-btn">
              <Plus className="w-4 h-4" />
              {creating ? 'جاري الإضافة...' : 'إضافة مستخدم'}
            </Button>
          </form>
        </Card>

        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-6"><Skeleton className="h-40 w-full" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4 font-bold">الكود</th>
                    <th className="py-3 px-4 font-bold">الاسم</th>
                    <th className="py-3 px-4 font-bold">الهاتف / البريد</th>
                    <th className="py-3 px-4 font-bold">الدور</th>
                    <th className="py-3 px-4 font-bold">الفصل / الحضور</th>
                    <th className="py-3 px-4 font-bold">الرسوم</th>
                    <th className="py-3 px-4 font-bold">الحالة</th>
                    <th className="py-3 px-4 font-bold">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4 font-mono text-xs font-bold text-[#065F46] dark:text-emerald-400">
                        {u.student_code ?? '-'}
                      </td>
                      <td className="py-3 px-4 font-bold">{u.name}</td>
                      <td className="py-3 px-4 text-xs" dir="ltr">{u.phone || u.email || 'بدون هاتف'}</td>
                      <td className="py-3 px-4">
                        <Badge variant={u.role === 'admin' ? 'gold' : u.role === 'teacher' ? 'blue' : 'emerald'}>
                          {u.role === 'admin' ? 'مدير' : u.role === 'teacher' ? 'معلم' : 'طالب'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {u.role === 'student' ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-slate-500">{u.class_name ?? 'عام'}</span>
                            <button type="button" onClick={() => handleToggleAttendance(u)} className="cursor-pointer">
                              <Badge variant={u.attendance_mode === 'online' ? 'blue' : 'slate'}>
                                {u.attendance_mode === 'online' ? 'أونلاين' : 'أوفلاين'}
                              </Badge>
                            </button>
                          </div>
                        ) : '-'}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {u.role === 'student' ? (
                          editingFeeUserId === u.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                value={editingFeeValue}
                                onChange={(e) => setEditingFeeValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveEditFee(u);
                                  if (e.key === 'Escape') setEditingFeeUserId(null);
                                }}
                                className="w-20 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-bold focus:border-[#065F46] focus:outline-none"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => saveEditFee(u)}
                                className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60 cursor-pointer"
                                title="حفظ"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingFeeUserId(null)}
                                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                title="إلغاء"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button type="button" onClick={() => handleToggleFeeType(u)} className="cursor-pointer">
                                {u.fee_type === 'exempt' ? (
                                  <Badge variant="gold">معفي</Badge>
                                ) : (
                                  <Badge variant="emerald">
                                    {u.monthly_fee ?? (u.attendance_mode === 'online' ? 200 : 50)} ج.م/شهر
                                  </Badge>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditFee(u)}
                                className="p-1 rounded-lg text-slate-400 hover:text-[#065F46] hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer transition"
                                title="تعديل الرسوم"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )
                        ) : '-'}
                      </td>
                      <td className="py-3 px-4">
                        <button type="button" onClick={() => handleToggleActive(u)} className="cursor-pointer">
                          <Badge variant={u.is_active ? 'emerald' : 'red'}>
                            {u.is_active ? 'نشط' : 'موقوف'}
                          </Badge>
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setEditingUser(u)}
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#065F46]" />
                            تعديل بيانات الطالب
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(u.id)}>
                            <Trash2 className="w-4 h-4 text-red-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {editingUser && (
        <StudentEditModal
          title={`تعديل بيانات: ${editingUser.name}`}
          showPassword
          classes={classes}
          initial={{
            name: editingUser.name,
            phone: editingUser.phone ?? '',
            parent_phone: editingUser.parent_phone ?? '',
            class_id: editingUser.class_id ?? null,
            current_surah: editingUser.current_surah ?? 114,
            attendance_mode: editingUser.attendance_mode ?? 'offline',
            fee_type: editingUser.fee_type ?? 'paid',
            monthly_fee: editingUser.monthly_fee ?? 50,
            age: editingUser.age ?? null,
            education_stage: editingUser.education_stage ?? '',
            education_type: editingUser.education_type ?? '',
            country: editingUser.country ?? 'مصر',
            governorate: editingUser.governorate ?? '',
            village: editingUser.village ?? '',
          }}
          onSave={async (data) => {
            const payload: Record<string, unknown> = {
              name: data.name.trim(),
              phone: data.phone.trim(),
            };
            if (data.password && data.password.trim().length >= 6) {
              payload.password = data.password.trim();
            }
            if (editingUser.role === 'student') {
              Object.assign(payload, {
                parent_phone: data.parent_phone.trim(),
                class_id: data.class_id,
                current_surah: data.current_surah,
                attendance_mode: data.attendance_mode,
                fee_type: data.fee_type,
                monthly_fee: data.fee_type === 'exempt' ? 0 : data.monthly_fee,
                age: data.age,
                education_stage: data.education_stage.trim() || null,
                education_type: data.education_type || null,
                country: data.country.trim() || null,
                governorate: data.governorate.trim() || null,
                village: data.village.trim() || null,
              });
            }
            await adminApi.updateUser(editingUser.id, payload);
            showToast('تم حفظ تعديلات البيانات بنجاح');
            load();
          }}
          onClose={() => setEditingUser(null)}
        />
      )}
    </DashboardLayout>
  );
}
