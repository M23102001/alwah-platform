import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { MushafReader } from '../components/MushafReader';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { quranApi } from '../services/quran.api';
import type { SurahMeta } from '../types';

export function MushafPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [surahNumber, setSurahNumber] = useState<number>(114);

  useEffect(() => {
    quranApi.listSurahs().then((res) => setSurahs(res.surahs)).catch(() => {});
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-5 max-w-4xl mx-auto">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-[#065F46] dark:text-emerald-400" />
            {isAr ? 'المصحف الإلكتروني — أكاديمية ألواح' : 'Alwah Electronic Mushaf'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isAr
              ? 'اقرأ وتابع السور والآيات بنص قرآني موثوق ومريح للقراءة على الهاتف والكمبيوتر'
              : 'Read and follow all 114 Surahs with verified Quranic text'}
          </p>
        </div>

        <MushafReader
          surahNumber={surahNumber}
          surahs={surahs}
          onSurahChange={setSurahNumber}
        />
      </div>
    </DashboardLayout>
  );
}
