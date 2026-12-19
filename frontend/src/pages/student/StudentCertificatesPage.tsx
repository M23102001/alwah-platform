import { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import { Card, Skeleton } from '../../components/ui';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { getMediaUrl } from '../../services/api';
import { mediaApi } from '../../services/media.api';
import type { CertificateItem } from '../../types';

export function StudentCertificatesPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const [certs, setCerts] = useState<CertificateItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    mediaApi
      .listCertificates()
      .then((res) => setCerts(res.certificates))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Award className="w-6 h-6 text-[#D97706]" />
            {isAr ? 'لوحة الشرف والشهادات' : 'Honor Wall & Certificates'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isAr ? 'شهادات التقدير والإجازات لطلاب أكاديمية أَلْوَاح' : 'Appreciation certificates & Ijazah awards'}
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        ) : certs.length === 0 ? (
          <Card className="p-10 text-center text-slate-500">
            {isAr ? 'لم تُصدر شهادات بعد' : 'No certificates issued yet'}
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {certs.map((c) => (
              <Card key={c.id} className="overflow-hidden">
                <img
                  src={getMediaUrl(c.image_r2_key)}
                  alt={c.title}
                  className="w-full h-52 object-cover bg-slate-100"
                />
                <div className="p-4 space-y-1">
                  <h3 className="font-bold text-slate-900">{c.title}</h3>
                  <p className="text-sm text-[#065F46] font-semibold">{c.student_name}</p>
                  <p className="text-xs text-slate-400">{c.issued_at.slice(0, 10)}</p>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
