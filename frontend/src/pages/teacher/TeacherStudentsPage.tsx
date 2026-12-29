import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Pencil, Search } from 'lucide-react';
import { StudentEditModal } from '../../components/StudentEditModal';
import { Badge, Button, Card, Select, Skeleton } from '../../components/ui';
import { useDebounce } from '../../hooks/useDebounce';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { teacherApi } from '../../services/teacher.api';
import type { TeacherStudent } from '../../types';

export function TeacherStudentsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [classId, setClassId] = useState<number | ''>('');
  const [classes, setClasses] = useState<Array<{ id: number; name: string; schedule: string }>>([]);
  const [students, setStudents] = useState<TeacherStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingStudent, setEditingStudent] = useState<TeacherStudent | null>(null);

  const loadStudents = () => {
    setLoading(true);
    teacherApi
      .listStudents(debouncedSearch, classId)
      .then((res) => setStudents(res.students))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    teacherApi.listClasses().then((res) => setClasses(res.classes)).catch(() => {});
  }, []);

  useEffect(() => {
    loadStudents();
  }, [debouncedSearch, classId]);

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">دليل الطلاب والفصول</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              اختر فصلاً معيناً أو اتركه على «كل الفصول» ليظهر الجميع
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <div className="w-full sm:w-52">
              <Select
                value={classId}
                onChange={(e) => setClassId(e.target.value ? Number(e.target.value) : '')}
              >
                <option value="">كل الفصول (الجميع)</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="relative w-full sm:w-72">
              <input
                type="search"
                placeholder="بحث بالاسم أو الكود أو الهاتف..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pr-10 pl-4 py-2.5 text-sm focus:border-[#065F46] focus:outline-none"
              />
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
            </div>
          </div>
        </div>

        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : students.length === 0 ? (
            <div className="p-10 text-center text-slate-500">لا يوجد طلاب مطابقون للبحث</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3.5 px-4 font-bold">الكود</th>
                    <th className="py-3.5 px-4 font-bold">اسم الطالب</th>
                    <th className="py-3.5 px-4 font-bold">اللوح الحالي</th>
                    <th className="py-3.5 px-4 font-bold">المصروفات</th>
                    <th className="py-3.5 px-4 font-bold">الفصل / الحضور</th>
                    <th className="py-3.5 px-4 font-bold">الهاتف</th>
                    <th className="py-3.5 px-4 font-bold">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {students.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400">{st.student_code}</td>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{st.name}</td>
                      <td className="py-3 px-4">
                        {st.latest_lawh_from && st.latest_lawh_to ? (
                          <Badge variant="emerald">
                            {st.current_surah_name ?? `سورة ${st.current_surah}`} ({st.latest_lawh_from}-{st.latest_lawh_to})
                          </Badge>
                        ) : st.current_surah && st.current_surah < 114 ? (
                          <Badge variant="emerald">
                            {st.current_surah_name ?? `سورة ${st.current_surah}`}
                          </Badge>
                        ) : (
                          <Badge variant="slate">لم يبدأ اللوح</Badge>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={st.fee_type === 'exempt' ? 'gold' : 'slate'}>
                          {st.fee_type === 'exempt' ? 'معفى' : 'يدفع'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-600 dark:text-slate-300">{st.class_name ?? 'عام'}</span>
                          <Badge variant={st.attendance_mode === 'online' ? 'blue' : 'slate'}>
                            {st.attendance_mode === 'online' ? 'أونلاين' : 'أوفلاين'}
                          </Badge>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300" dir="ltr">
                        {st.phone || '-'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            onClick={() => navigate(`/teacher/recitation?studentId=${st.id}`)}
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            تسميع
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setEditingStudent(st)}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            تعديل بيانات الطالب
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

      {editingStudent && (
        <StudentEditModal
          title={`تعديل بيانات الطالب: ${editingStudent.name}`}
          classes={classes}
          initial={{
            name: editingStudent.name,
            phone: editingStudent.phone ?? '',
            parent_phone: editingStudent.parent_phone ?? '',
            family_code: editingStudent.family_code ?? '',
            class_id: editingStudent.class_id ?? null,
            current_surah: editingStudent.current_surah ?? 114,
            attendance_mode: editingStudent.attendance_mode ?? 'offline',
            branch: editingStudent.branch ?? 'المنشأة الجديدة',
            fee_type: editingStudent.fee_type ?? 'paid',
            monthly_fee: editingStudent.monthly_fee ?? 50,
            age: editingStudent.age ?? null,
            education_stage: editingStudent.education_stage ?? '',
            education_type: editingStudent.education_type ?? '',
            country: editingStudent.country ?? 'مصر',
            governorate: editingStudent.governorate ?? '',
            village: editingStudent.village ?? '',
          }}
          onSave={async (data) => {
            await teacherApi.updateStudent(editingStudent.id, {
              name: data.name.trim(),
              phone: data.phone.trim(),
              parent_phone: data.parent_phone.trim(),
              family_code: data.family_code?.trim() || null,
              branch: data.branch ?? 'المنشأة الجديدة',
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
            showToast('تم حفظ بيانات الطالب بنجاح');
            loadStudents();
          }}
          onClose={() => setEditingStudent(null)}
        />
      )}
    </DashboardLayout>
  );
}
