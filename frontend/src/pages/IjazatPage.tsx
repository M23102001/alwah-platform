import { useEffect, useState, type FormEvent } from 'react';
import { Award, BookOpen, CheckCircle2, ClipboardList, Edit3, Plus, ScrollText, Trash2, Users } from 'lucide-react';
import { Badge, Button, Card, Input, Select, Skeleton } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { DashboardLayout } from '../layouts/DashboardLayout';
import {
  programsApi,
  type EnrollmentStatus,
  type ProgramCategory,
  type ProgramEnrollment,
  type ScientificProgram,
} from '../services/programs.api';

const CATEGORY_LABEL: Record<ProgramCategory, string> = {
  quran_ijazah: 'إجازات القرآن الكريم',
  tajweed_course: 'دورات التجويد',
  hadith_ijazah: 'إجازات الحديث الشريف',
};

const STATUS_LABEL: Record<EnrollmentStatus, string> = {
  pending: 'قيد المراجعة',
  approved: 'مقبول',
  active: 'منتظم بالدراسة',
  completed: 'مكتمل / مجاز',
  rejected: 'مرفوض',
};

export function IjazatPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [programs, setPrograms] = useState<ScientificProgram[]>([]);
  const [enrollments, setEnrollments] = useState<ProgramEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProgramCategory>('all');

  // Enroll modal
  const [enrollProgram, setEnrollProgram] = useState<ScientificProgram | null>(null);
  const [appName, setAppName] = useState(user?.name ?? '');
  const [appPhone, setAppPhone] = useState('');
  const [appAge, setAppAge] = useState('');
  const [appLevel, setAppLevel] = useState('');
  const [appNotes, setAppNotes] = useState('');
  const [submittingEnroll, setSubmittingEnroll] = useState(false);

  // Admin create/edit form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProgramCategory>('quran_ijazah');
  const [description, setDescription] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [ageGroup, setAgeGroup] = useState('');
  const [conditions, setConditions] = useState('');
  const [duration, setDuration] = useState('');
  const [fees, setFees] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [sanadDetails, setSanadDetails] = useState('');
  const [riwayatOrBooks, setRiwayatOrBooks] = useState('');
  const [levelsText, setLevelsText] = useState('');
  const [savingProg, setSavingProg] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await programsApi.list(isAdmin);
      setPrograms(res.programs);
      if (isAdmin) {
        const enr = await programsApi.adminListEnrollments();
        setEnrollments(enr.enrollments);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [isAdmin]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('quran_ijazah');
    setDescription('');
    setTargetAudience('');
    setAgeGroup('');
    setConditions('');
    setDuration('');
    setFees('');
    setTeacherName('');
    setSanadDetails('');
    setRiwayatOrBooks('');
    setLevelsText('');
  };

  const openEdit = (p: ScientificProgram) => {
    setEditingId(p.id);
    setTitle(p.title);
    setCategory(p.category);
    setDescription(p.description);
    setTargetAudience(p.target_audience);
    setAgeGroup(p.age_group);
    setConditions(p.conditions);
    setDuration(p.duration);
    setFees(p.fees);
    setTeacherName(p.teacher_name);
    setSanadDetails(p.sanad_details);
    setRiwayatOrBooks(p.riwayat_or_books);
    setLevelsText(p.levels_text);
    setShowForm(true);
  };

  const handleSaveProgram = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProg(true);
    try {
      const payload = {
        title,
        category,
        description,
        target_audience: targetAudience,
        age_group: ageGroup,
        conditions,
        duration,
        fees,
        teacher_name: teacherName,
        sanad_details: sanadDetails,
        riwayat_or_books: riwayatOrBooks,
        levels_text: levelsText,
      };
      if (editingId) {
        await programsApi.adminUpdate(editingId, payload);
        showToast('تم تحديث البرنامج العلمي بنجاح');
      } else {
        await programsApi.adminCreate(payload);
        showToast('تمت إضافة البرنامج العلمي بنجاح');
      }
      setShowForm(false);
      resetForm();
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ البرنامج', 'error');
    } finally {
      setSavingProg(false);
    }
  };

  const handleDeleteProgram = async (id: number) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا البرنامج؟')) return;
    await programsApi.adminDelete(id);
    showToast('تم حذف البرنامج');
    await load();
  };

  const handleEnrollSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!enrollProgram) return;
    setSubmittingEnroll(true);
    try {
      await programsApi.enroll(enrollProgram.id, {
        applicant_name: appName,
        applicant_phone: appPhone,
        age: appAge ? Number(appAge) : null,
        current_level: appLevel,
        notes: appNotes,
      });
      showToast('تم تسجيل طلبك في البرنامج بنجاح، ستتواصل معك الإدارة قريبًا');
      setEnrollProgram(null);
      setAppPhone('');
      setAppAge('');
      setAppLevel('');
      setAppNotes('');
      if (isAdmin) await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر إرسال طلب التسجيل', 'error');
    } finally {
      setSubmittingEnroll(false);
    }
  };

  const handleStatusChange = async (id: number, status: EnrollmentStatus) => {
    await programsApi.adminUpdateEnrollment(id, status);
    showToast('تم تحديث حالة التسجيل');
    setEnrollments((prev) => prev.map((e) => (e.id === id ? { ...e, status } : e)));
  };

  const filtered = programs.filter((p) => categoryFilter === 'all' || p.category === categoryFilter);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <ScrollText className="w-7 h-7 text-[#D97706]" />
              الإجازات والبرامج العلمية
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              إجازات القرآن الكريم بالسند المتصل إلى النبي صلى الله عليه وسلم، دورات التجويد للكبار والصغار، وإجازات الحديث الشريف
            </p>
          </div>

          {isAdmin && (
            <Button
              onClick={() => {
                resetForm();
                setShowForm((s) => !s);
              }}
              className="alwah-shimmer-btn"
            >
              <Plus className="w-4 h-4" />
              إضافة برنامج أو إجازة
            </Button>
          )}
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-2">
          {(['all', 'quran_ijazah', 'tajweed_course', 'hadith_ijazah'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition ${
                categoryFilter === cat
                  ? 'bg-[#065F46] text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {cat === 'all' ? 'جميع البرامج' : CATEGORY_LABEL[cat]}
            </button>
          ))}
        </div>

        {/* Admin Form */}
        {isAdmin && showForm && (
          <Card className="p-5 border-emerald-200 dark:border-emerald-800 space-y-4">
            <h2 className="font-extrabold text-lg text-[#065F46] dark:text-emerald-400">
              {editingId ? 'تعديل البرنامج العلمي' : 'إضافة برنامج علمي أو إجازة جديدة'}
            </h2>
            <form onSubmit={handleSaveProgram} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label="اسم البرنامج" value={title} onChange={(e) => setTitle(e.target.value)} required />
              <Select
                label="نوع الإجازة أو الدورة"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProgramCategory)}
              >
                <option value="quran_ijazah">إجازات القرآن الكريم</option>
                <option value="tajweed_course">دورات التجويد</option>
                <option value="hadith_ijazah">إجازات الحديث الشريف</option>
              </Select>
              <Input label="الفئة المستهدفة" value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)} />
              <Input label="الفئة العمرية" value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)} />
              <Input label="المدة" value={duration} onChange={(e) => setDuration(e.target.value)} />
              <Input label="الرسوم (إن وجدت)" value={fees} onChange={(e) => setFees(e.target.value)} />
              <Input label="المعلم / الشيخ المسؤول" value={teacherName} onChange={(e) => setTeacherName(e.target.value)} />
              <Input label="الروايات / الكتب المعتمدة" value={riwayatOrBooks} onChange={(e) => setRiwayatOrBooks(e.target.value)} />
              <Input label="المستويات" value={levelsText} onChange={(e) => setLevelsText(e.target.value)} />
              <Input label="شروط التسجيل" value={conditions} onChange={(e) => setConditions(e.target.value)} />
              <Input label="تفاصيل السند المعتمد" value={sanadDetails} onChange={(e) => setSanadDetails(e.target.value)} />
              <Input label="وصف البرنامج" value={description} onChange={(e) => setDescription(e.target.value)} />
              <div className="md:col-span-2 flex gap-2 justify-end">
                <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>
                  إلغاء
                </Button>
                <Button type="submit" disabled={savingProg} className="alwah-shimmer-btn">
                  {savingProg ? 'جاري الحفظ...' : 'حفظ البرنامج'}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* Program Cards */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((p) => (
              <Card key={p.id} className="p-5 flex flex-col justify-between space-y-4 border-t-4 border-t-[#065F46]">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant={p.category === 'quran_ijazah' ? 'gold' : p.category === 'tajweed_course' ? 'emerald' : 'blue'}>
                      {CATEGORY_LABEL[p.category]}
                    </Badge>
                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => openEdit(p)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                          <Edit3 className="w-4 h-4 text-[#065F46]" />
                        </button>
                        <button type="button" onClick={() => handleDeleteProgram(p.id)} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </button>
                      </div>
                    )}
                  </div>

                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{p.title}</h3>
                  {p.description && (
                    <p className="text-xs leading-6 text-slate-600 dark:text-slate-300">{p.description}</p>
                  )}

                  <div className="space-y-1.5 text-xs bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl">
                    {p.age_group && <div><span className="font-bold text-[#065F46] dark:text-emerald-400">الفئة العمرية:</span> {p.age_group}</div>}
                    {p.target_audience && <div><span className="font-bold text-[#065F46] dark:text-emerald-400">المستهدفون:</span> {p.target_audience}</div>}
                    {p.riwayat_or_books && <div><span className="font-bold text-[#065F46] dark:text-emerald-400">الروايات / الكتب:</span> {p.riwayat_or_books}</div>}
                    {p.levels_text && <div><span className="font-bold text-[#065F46] dark:text-emerald-400">المستويات:</span> {p.levels_text}</div>}
                    {p.conditions && <div><span className="font-bold text-[#065F46] dark:text-emerald-400">الشروط:</span> {p.conditions}</div>}
                    {p.duration && <div><span className="font-bold text-[#065F46] dark:text-emerald-400">المدة:</span> {p.duration}</div>}
                    {p.fees && <div><span className="font-bold text-[#065F46] dark:text-emerald-400">الرسوم:</span> {p.fees}</div>}
                    {p.teacher_name && <div><span className="font-bold text-[#065F46] dark:text-emerald-400">المشرف / الشيخ:</span> {p.teacher_name}</div>}
                    {p.sanad_details && <div><span className="font-bold text-amber-700 dark:text-amber-400">السند:</span> {p.sanad_details}</div>}
                  </div>
                </div>

                <Button
                  type="button"
                  onClick={() => {
                    setEnrollProgram(p);
                    setAppName(user?.name ?? '');
                  }}
                  className="w-full alwah-shimmer-btn"
                >
                  <Award className="w-4 h-4" />
                  التسجيل أو الاستفسار
                </Button>
              </Card>
            ))}
          </div>
        )}

        {/* Admin Enrollments Management */}
        {isAdmin && (
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-[#065F46]" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                طلبات التسجيل في البرامج والإجازات ({enrollments.length})
              </h2>
            </div>

            {enrollments.length === 0 ? (
              <p className="text-sm text-slate-500">لا توجد طلبات تسجيل حتى الآن.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b">
                    <tr>
                      <th className="py-2.5 px-3 font-bold">المتقدم</th>
                      <th className="py-2.5 px-3 font-bold">الهاتف</th>
                      <th className="py-2.5 px-3 font-bold">البرنامج</th>
                      <th className="py-2.5 px-3 font-bold">السن / المستوى</th>
                      <th className="py-2.5 px-3 font-bold">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {enrollments.map((en) => (
                      <tr key={en.id}>
                        <td className="py-2.5 px-3 font-bold">{en.applicant_name}</td>
                        <td className="py-2.5 px-3 text-xs" dir="ltr">{en.applicant_phone}</td>
                        <td className="py-2.5 px-3 text-xs">{en.program_title}</td>
                        <td className="py-2.5 px-3 text-xs">
                          {en.age ? `${en.age} سنة` : '—'} {en.current_level ? `• ${en.current_level}` : ''}
                        </td>
                        <td className="py-2.5 px-3">
                          <Select
                            value={en.status}
                            onChange={(e) => handleStatusChange(en.id, e.target.value as EnrollmentStatus)}
                          >
                            {Object.entries(STATUS_LABEL).map(([k, label]) => (
                              <option key={k} value={k}>
                                {label}
                              </option>
                            ))}
                          </Select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}
      </div>

      {/* Enroll Modal */}
      {enrollProgram && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-lg text-[#065F46] dark:text-emerald-400">
                التسجيل في: {enrollProgram.title}
              </h3>
              <button
                type="button"
                onClick={() => setEnrollProgram(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEnrollSubmit} className="space-y-3">
              <Input label="الاسم الكامل" value={appName} onChange={(e) => setAppName(e.target.value)} required />
              <Input label="رقم الهاتف / الواتساب" value={appPhone} onChange={(e) => setAppPhone(e.target.value)} required dir="ltr" />
              <Input label="السن (اختياري)" type="number" value={appAge} onChange={(e) => setAppAge(e.target.value)} />
              <Input label="المستوى الحالي في الحفظ أو التجويد" value={appLevel} onChange={(e) => setAppLevel(e.target.value)} />
              <Input label="ملاحظات أو استفسار" value={appNotes} onChange={(e) => setAppNotes(e.target.value)} />
              <div className="flex gap-2 justify-end pt-2">
                <Button type="button" variant="secondary" onClick={() => setEnrollProgram(null)}>
                  إلغاء
                </Button>
                <Button type="submit" disabled={submittingEnroll} className="alwah-shimmer-btn">
                  <CheckCircle2 className="w-4 h-4" />
                  {submittingEnroll ? 'جاري الإرسال...' : 'تأكيد التسجيل'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </DashboardLayout>
  );
}
