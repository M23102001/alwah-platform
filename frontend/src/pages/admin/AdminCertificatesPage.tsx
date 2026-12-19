import { useEffect, useState, type FormEvent } from 'react';
import { Award, Trash2, Upload } from 'lucide-react';
import { Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { getMediaUrl } from '../../services/api';
import { mediaApi } from '../../services/media.api';
import { teacherApi } from '../../services/teacher.api';
import type { CertificateItem, TeacherStudent } from '../../types';

export function AdminCertificatesPage() {
  const { showToast } = useToast();
  const [certs, setCerts] = useState<CertificateItem[]>([]);
  const [students, setStudents] = useState<TeacherStudent[]>([]);
  const [loading, setLoading] = useState(true);

  const [studentId, setStudentId] = useState('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([mediaApi.listCertificates(), teacherApi.listStudents()])
      .then(([cRes, sRes]) => {
        setCerts(cRes.certificates);
        setStudents(sRes.students);
        if (!studentId && sRes.students[0]) setStudentId(String(sRes.students[0].id));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!file || !studentId) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('student_id', studentId);
      form.append('title', title);
      form.append('file', file);
      await mediaApi.uploadCertificate(form);
      showToast('تم رفع الشهادة بنجاح');
      setTitle('');
      setFile(null);
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر رفع الشهادة', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Award className="w-6 h-6 text-[#D97706]" />
            إدارة لوحة الشرف والشهادات (R2)
          </h1>
          <p className="text-sm text-slate-500">رفع صور الشهادات للطلاب (PNG / JPG / WebP بحد أقصى 5MB)</p>
        </div>

        <Card className="p-5">
          <form onSubmit={handleUpload} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <Select label="الطالب" value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.student_code})
                </option>
              ))}
            </Select>
            <Input label="عنوان الشهادة" placeholder="مثال: إتمام جزء عم" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-slate-700">صورة الشهادة</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                required
                className="w-full text-xs file:ml-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-[#065F46] file:font-semibold"
              />
            </label>
            <Button type="submit" disabled={uploading}>
              <Upload className="w-4 h-4" />
              {uploading ? 'جاري الرفع...' : 'رفع الشهادة'}
            </Button>
          </form>
        </Card>

        {loading ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {certs.map((c) => (
              <Card key={c.id} className="overflow-hidden">
                <img src={getMediaUrl(c.image_r2_key)} alt={c.title} className="w-full h-48 object-cover bg-slate-100" />
                <div className="p-4 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{c.title}</div>
                    <div className="text-xs text-[#065F46] font-semibold">{c.student_name}</div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await mediaApi.deleteCertificate(c.id);
                      showToast('تم حذف الشهادة');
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
