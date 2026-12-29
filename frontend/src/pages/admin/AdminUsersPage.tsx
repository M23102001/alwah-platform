import { useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import { StudentEditModal } from '../../components/StudentEditModal';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { adminApi } from '../../services/admin.api';
import { quranApi } from '../../services/quran.api';
import type { AdminClassRow, AdminUserRow, SurahMeta, UserRole } from '../../types';

export function AdminUsersPage({ section = 'staff' }: { section?: 'staff' | 'students' }) {
  const isStudents = section === 'students';
  const { showToast } = useToast();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [classes, setClasses] = useState<AdminClassRow[]>([]);
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [modeFilter, setModeFilter] = useState<'all' | 'online' | 'offline'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>(isStudents ? 'student' : 'teacher');
  const [branch, setBranch] = useState<'المنشأة الجديدة' | 'تاج العجم'>('المنشأة الجديدة');
  const [branchFilter, setBranchFilter] = useState<'all' | 'المنشأة الجديدة' | 'تاج العجم'>('all');
  const [classId, setClassId] = useState<string>('');
  const [currentSurah, setCurrentSurah] = useState<number>(114);
  const [educationStage, setEducationStage] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [familyCode, setFamilyCode] = useState('');
  const [resets, setResets] = useState<
    Array<{ id: number; user_name: string; identifier: string; role: string; otp_code: string; status: string }>
  >([]);
  const [attendanceMode, setAttendanceMode] = useState<'offline' | 'online'>('offline');
  const [feeType, setFeeType] = useState<'paid' | 'exempt'>('paid');
  const [monthlyFee, setMonthlyFee] = useState('50');
  const [creating, setCreating] = useState(false);

  // Inline fee editing state
  const [editingFeeUserId, setEditingFeeUserId] = useState<number | null>(null);
  const [editingFeeValue, setEditingFeeValue] = useState('');
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [showAllUsers, setShowAllUsers] = useState(false);

  // Bulk add state
  const [bulkNamesText, setBulkNamesText] = useState('');
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkCreated, setBulkCreated] = useState<Array<{ name: string; student_code: string }>>([]);

  const load = () => {
    setLoading(true);
    Promise.all([adminApi.listUsers(), adminApi.listClasses(), quranApi.listSurahs(), adminApi.listPasswordResets()])
      .then(([uRes, cRes, qRes, rRes]) => {
        setUsers(uRes.users);
        setClasses(cRes.classes);
        setSurahs(qRes.surahs);
        setResets(rRes.resets);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setRole(isStudents ? 'student' : 'teacher');
  }, [isStudents]);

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
        branch,
        class_id: role === 'student' && classId ? Number(classId) : null,
        current_surah: role === 'student' ? currentSurah : undefined,
        education_stage: role === 'student' && educationStage.trim() ? educationStage.trim() : undefined,
        parent_phone: role === 'student' && parentPhone.trim() ? parentPhone.trim() : undefined,
        family_code: role === 'student' && familyCode.trim() ? familyCode.trim() : undefined,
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
        branch,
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
            {isStudents ? 'إدارة الطلاب' : 'المعلمون والمستخدمون'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isStudents
              ? (
                <>
                  يمكنك إضافة الطلاب بالاسم فقط (بدون رقم هاتف أو ولي أمر) — يدخل الطالب بكوده + كلمة السر الموحدة{' '}
                  <code className="font-bold">123456</code>
                </>
              )
              : 'إدارة حسابات المعلمين والمشرفين وأولياء الأمور وصلاحيات الخزنة والفروع'}
          </p>
        </div>

        {/* Bulk Add Card (Students Only) */}
        {isStudents && (
        <Card className="p-5 border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/20 space-y-4">
          <div className="flex items-center gap-2 font-extrabold text-slate-900 dark:text-white">
            <Users className="w-5 h-5 text-[#065F46] dark:text-emerald-400" />
            <span>إضافة مجموعة طلاب دفعة واحدة (بالأسماء فقط — بدون أرقام هواتف)</span>
          </div>
          <form onSubmit={handleBulkAdd} className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <label className="lg:col-span-2 block space-y-1.5">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                اكتب أسماء الطلاب (كل اسم في سطر منفصل) — يأخذ الإعدادات المختارة بالأسفل (الفرع / الفصل / أوفلاين أو أونلاين / الرسوم)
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
        )}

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
            {!isStudents && (
              <Select label="الدور" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                <option value="teacher">معلم / معلمة</option>
                <option value="admin">مدير</option>
                <option value="parent">ولي أمر</option>
              </Select>
            )}
            <Select label="الفرع" value={branch} onChange={(e) => setBranch(e.target.value as 'المنشأة الجديدة' | 'تاج العجم')}>
              <option value="المنشأة الجديدة">فرع المنشأة الجديدة</option>
              <option value="تاج العجم">فرع تاج العجم</option>
            </Select>

            {role === 'student' && (
              <>
                <Select label="الفصل / الحلقة والمواعيد (اختياري)" value={classId} onChange={(e) => setClassId(e.target.value)}>
                  <option value="">— عام (يظهر للجميع) —</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.schedule}
                    </option>
                  ))}
                </Select>
                <Select
                  label="السورة الحالية للطالب"
                  value={currentSurah}
                  onChange={(e) => setCurrentSurah(Number(e.target.value))}
                >
                  {surahs.map((s) => (
                    <option key={s.number} value={s.number}>
                      {s.number}. {s.name_ar}
                    </option>
                  ))}
                </Select>
                <Input
                  label="الصف / المرحلة الدراسية (اختياري)"
                  placeholder="مثال: الرابع الابتدائي"
                  value={educationStage}
                  onChange={(e) => setEducationStage(e.target.value)}
                />
                <Input label="هاتف ولي الأمر (اختياري)" value={parentPhone} onChange={(e) => setParentPhone(e.target.value)} dir="ltr" />
                <Input label="الكود الموحد للأشقاء (اختياري)" placeholder="FAM-101" value={familyCode} onChange={(e) => setFamilyCode(e.target.value)} dir="ltr" />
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
              {creating ? 'جاري الإضافة...' : isStudents ? 'إضافة طالب' : 'إضافة مستخدم'}
            </Button>
          </form>
        </Card>

        <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {isStudents && (['all', 'offline', 'online'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModeFilter(m)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                  modeFilter === m
                    ? 'bg-[#065F46] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                {m === 'all' ? 'الكل' : m === 'online' ? 'أونلاين فقط' : 'أوفلاين فقط'}
              </button>
            ))}
            <Select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value as 'all' | 'المنشأة الجديدة' | 'تاج العجم')}
            >
              <option value="all">كل الفروع</option>
              <option value="المنشأة الجديدة">فرع المنشأة الجديدة</option>
              <option value="تاج العجم">فرع تاج العجم</option>
            </Select>
          </div>
          <div className="w-full sm:w-64">
            <Input
              placeholder="بحث بالاسم أو الكود أو العنوان..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </Card>

        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-6"><Skeleton className="h-40 w-full" /></div>
          ) : (() => {
            const filteredUsers = users.filter((u) => {
              if (isStudents && u.role !== 'student') return false;
              if (!isStudents && u.role === 'student') return false;
              if (branchFilter !== 'all' && (u.branch ?? 'المنشأة الجديدة') !== branchFilter) return false;
              if (isStudents && modeFilter !== 'all') {
                if (u.role !== 'student' || u.attendance_mode !== modeFilter) return false;
              }
              const q = searchQuery.trim().toLowerCase();
              if (!q) return true;
              const addr = [u.country, u.governorate, u.village].filter(Boolean).join(' ').toLowerCase();
              return (
                u.name.toLowerCase().includes(q) ||
                (u.student_code ?? '').toLowerCase().includes(q) ||
                (u.phone ?? '').toLowerCase().includes(q) ||
                addr.includes(q)
              );
            });
            const isSearching = searchQuery.trim().length > 0;
            const visibleUsers = showAllUsers || isSearching ? filteredUsers : filteredUsers.slice(0, 2);

            return (
            <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    {isStudents && <th className="py-3 px-4 font-bold">الكود</th>}
                    <th className="py-3 px-4 font-bold">الاسم</th>
                    <th className="py-3 px-4 font-bold">العنوان</th>
                    {isStudents && <th className="py-3 px-4 font-bold">اللوح الحالي</th>}
                    <th className="py-3 px-4 font-bold">الدور</th>
                    {isStudents && <th className="py-3 px-4 font-bold">الفصل / النوع</th>}
                    {isStudents && <th className="py-3 px-4 font-bold">المصروفات</th>}
                    <th className="py-3 px-4 font-bold">الحالة</th>
                    <th className="py-3 px-4 font-bold">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleUsers.map((u) => {
                      const surahName =
                        u.role === 'student' && u.current_surah
                          ? surahs.find((s) => s.number === u.current_surah)?.name_ar ?? `سورة ${u.current_surah}`
                          : '—';
                      const addressText = [u.country, u.governorate, u.village].filter(Boolean).join(' - ') || '—';
                      return (
                    <tr key={u.id}>
                      {isStudents && (
                      <td className="py-3 px-4 font-mono text-xs font-bold text-[#065F46] dark:text-emerald-400">
                        {u.student_code ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1">
                              <span>{u.student_code}</span>
                              <button
                                type="button"
                                onClick={async () => {
                                  await navigator.clipboard.writeText(u.student_code!);
                                  showToast(`تم نسخ الكود: ${u.student_code}`);
                                }}
                                className="p-1 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900 cursor-pointer"
                                title="نسخ الكود لولي الأمر"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            {u.family_code && (
                              <div className="text-[10px] text-amber-700 dark:text-amber-400">
                                عائلي: {u.family_code}
                              </div>
                            )}
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                      )}
                      <td className="py-3 px-4 font-bold">
                        <div>{u.name}</div>
                        <div className="text-[11px] font-normal text-slate-400" dir="ltr">
                          {u.phone || u.email || 'بدون هاتف'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{addressText}</td>
                      {isStudents && <td className="py-3 px-4 text-xs font-bold text-[#065F46] dark:text-emerald-400">{surahName}</td>}
                      <td className="py-3 px-4">
                        <Badge variant={u.role === 'admin' ? 'gold' : u.role === 'teacher' ? 'blue' : 'emerald'}>
                          {u.role === 'admin' ? 'مدير' : u.role === 'teacher' ? 'معلم' : u.role === 'parent' ? 'ولي أمر' : 'طالب'}
                        </Badge>
                        <div className="mt-1">
                          <button
                            type="button"
                            onClick={async () => {
                              const nextBranch = (u.branch ?? 'المنشأة الجديدة') === 'تاج العجم' ? 'المنشأة الجديدة' : 'تاج العجم';
                              await adminApi.updateUser(u.id, { branch: nextBranch });
                              setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, branch: nextBranch } : x)));
                              showToast(`تم تغيير الفرع إلى: ${nextBranch}`);
                            }}
                            className="cursor-pointer"
                            title="اضغط لتغيير الفرع"
                          >
                            <Badge variant={u.branch === 'تاج العجم' ? 'gold' : 'slate'}>
                              {u.branch ?? 'المنشأة الجديدة'}
                            </Badge>
                          </button>
                        </div>
                        {u.role === 'teacher' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminApi.updateUser(u.id, { can_collect_fees: u.can_collect_fees !== 1 });
                              showToast(u.can_collect_fees === 1 ? 'تم سحب صلاحية الخزنة' : 'تم منح صلاحية الخزنة والتحصيل');
                              load();
                            }}
                            className="block mt-1 cursor-pointer"
                          >
                            <Badge variant={u.can_collect_fees === 1 ? 'gold' : 'slate'}>
                              {u.can_collect_fees === 1 ? 'مسؤول خزنة ✓' : 'منح صلاحية الخزنة'}
                            </Badge>
                          </button>
                        )}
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
                      );
                    })}
                    </tbody>
              </table>
            </div>
            {!isSearching && filteredUsers.length > 2 && (
              <div className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs bg-slate-50/60 dark:bg-slate-900/40">
                <span className="text-slate-500">
                  عرض {visibleUsers.length} من أصل {filteredUsers.length}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setShowAllUsers((v) => !v)}
                >
                  {showAllUsers ? 'إظهار أول 2 فقط' : `عرض الكل (${filteredUsers.length})`}
                </Button>
              </div>
            )}
            </>
            );
          })()}
        </Card>

        {resets.length > 0 && (
          <Card className="p-5 space-y-3">
            <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
              طلبات استعادة كلمة السر (الأكواد المؤقتة)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {resets.slice(0, 9).map((r) => (
                <div key={r.id} className="p-3 rounded-xl border bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold">{r.user_name} ({r.role})</div>
                    <div className="text-slate-500">{r.identifier}</div>
                  </div>
                  <div className="text-end">
                    <div className="font-mono font-extrabold text-sm text-[#065F46] dark:text-emerald-400">{r.otp_code}</div>
                    <Badge variant={r.status === 'pending' ? 'gold' : 'slate'}>{r.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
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
            family_code: editingUser.family_code ?? '',
            class_id: editingUser.class_id ?? null,
            current_surah: editingUser.current_surah ?? 114,
            attendance_mode: editingUser.attendance_mode ?? 'offline',
            branch: editingUser.branch ?? 'المنشأة الجديدة',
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
              branch: data.branch ?? 'المنشأة الجديدة',
            };
            if (data.password && data.password.trim().length >= 6) {
              payload.password = data.password.trim();
            }
            if (editingUser.role === 'student') {
              Object.assign(payload, {
                parent_phone: data.parent_phone.trim(),
                family_code: data.family_code?.trim() || null,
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
            await Promise.all([adminApi.listUsers(), adminApi.listClasses(), quranApi.listSurahs(), adminApi.listPasswordResets()]).then(([uRes, cRes, qRes, rRes]) => {
              setUsers(uRes.users);
              setClasses(cRes.classes);
              setSurahs(qRes.surahs);
              setResets(rRes.resets);
            });
          }}
          onClose={() => setEditingUser(null)}
        />
      )}
    </DashboardLayout>
  );
}
