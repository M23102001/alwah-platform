import { useEffect, useState } from 'react';
import { Award, Printer, Settings, Trophy } from 'lucide-react';
import { Badge, Button, Card, Input, Skeleton } from '../../components/ui';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { adminApi } from '../../services/admin.api';
import type { GradingRules, StudentRankRow } from '../../types';

export function AdminReportsPage() {
  const { showToast } = useToast();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [students, setStudents] = useState<StudentRankRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [rules, setRules] = useState<GradingRules | null>(null);
  const [savingRules, setSavingRules] = useState(false);

  useEffect(() => {
    adminApi.getGradingSettings().then((res) => setRules(res.rules)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    adminApi
      .getStudentReport(month)
      .then((res) => setStudents(res.students))
      .finally(() => setLoading(false));
  }, [month]);

  const topThree = students.slice(0, 3);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="print-only text-center border-b pb-4 mb-4">
          <h1 className="text-2xl font-extrabold">
            أكاديمية أَلْوَاح لتحفيظ القرآن الكريم — تقرير ترتيب الطلاب والأوائل
          </h1>
          <p className="text-sm text-slate-600 mt-1">الشهر: {month}</p>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 no-print">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Trophy className="w-6 h-6 text-[#D97706]" />
              تقارير الطلاب وترتيب الأوائل
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              ترتيب تلقائي حسب التقييمات والالتزام واختبارات السور لتكريم الأوائل بالجوائز والشهادات
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <Input label="الشهر" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            <Button variant="gold" onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              طباعة تقرير الأوائل
            </Button>
          </div>
        </div>

        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <>
            {topThree.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {topThree.map((st, idx) => (
                  <Card
                    key={st.student_id}
                    className={`p-5 relative overflow-hidden ${
                      idx === 0
                        ? 'border-amber-400 bg-gradient-to-br from-amber-50 to-white dark:from-amber-950/40 dark:to-slate-900 alwah-glow'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant={idx === 0 ? 'gold' : 'emerald'}>
                        {idx === 0 ? 'المركز الأول 🥇' : idx === 1 ? 'المركز الثاني 🥈' : 'المركز الثالث 🥉'}
                      </Badge>
                      <Award className="w-5 h-5 text-[#D97706]" />
                    </div>
                    <div className="mt-3">
                      <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {st.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {st.student_code} • {st.class_name ?? 'عام'}
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold">
                      <span>المعدل: {st.average_score}%</span>
                      <span>التسميع: {st.recitations_count}</span>
                      <span className="text-[#065F46] dark:text-emerald-400">{st.total_points} نقطة</span>
                    </div>
                  </Card>
                ))}
              </div>
            )}

            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4 font-bold">الترتيب</th>
                      <th className="py-3 px-4 font-bold">الكود</th>
                      <th className="py-3 px-4 font-bold">اسم الطالب</th>
                      <th className="py-3 px-4 font-bold">الفصل</th>
                      <th className="py-3 px-4 font-bold">أيام التسميع</th>
                      <th className="py-3 px-4 font-bold">الاختبارات المجتازة</th>
                      <th className="py-3 px-4 font-bold">معدل التقييم</th>
                      <th className="py-3 px-4 font-bold">النقاط</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {students.map((st) => (
                      <tr key={st.student_id}>
                        <td className="py-3 px-4 font-extrabold">#{st.rank}</td>
                        <td className="py-3 px-4 font-mono text-xs">{st.student_code}</td>
                        <td className="py-3 px-4 font-bold">{st.name}</td>
                        <td className="py-3 px-4 text-xs text-slate-500">{st.class_name ?? 'عام'}</td>
                        <td className="py-3 px-4">{st.recitations_count}</td>
                        <td className="py-3 px-4">{st.exams_passed}</td>
                        <td className="py-3 px-4">
                          <Badge variant={st.average_score >= 85 ? 'emerald' : st.average_score >= 62 ? 'gold' : 'red'}>
                            {st.average_score}%
                          </Badge>
                        </td>
                        <td className="py-3 px-4 font-extrabold text-[#065F46] dark:text-emerald-400">
                          {st.total_points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}

        {rules && (
          <Card className="p-5 space-y-4 no-print">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#065F46]" />
                <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                  إعدادات أوزان الأخطاء وقواعد التقييم المقترح
                </h2>
              </div>
              <Button
                size="sm"
                disabled={savingRules}
                onClick={async () => {
                  setSavingRules(true);
                  try {
                    const res = await adminApi.updateGradingSettings(rules);
                    setRules(res.rules);
                    showToast('تم حفظ إعدادات التقييم بنجاح');
                  } finally {
                    setSavingRules(false);
                  }
                }}
              >
                {savingRules ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
              </Button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              <Input
                label="وزن خطأ الحفظ"
                type="number"
                step="0.1"
                value={rules.hifz_weight}
                onChange={(e) => setRules({ ...rules, hifz_weight: Number(e.target.value) || 1 })}
              />
              <Input
                label="وزن خطأ التجويد"
                type="number"
                step="0.05"
                value={rules.tajweed_weight}
                onChange={(e) => setRules({ ...rules, tajweed_weight: Number(e.target.value) || 0.5 })}
              />
              <Input
                label="وزن خطأ التشكيل"
                type="number"
                step="0.05"
                value={rules.tashkeel_weight}
                onChange={(e) => setRules({ ...rules, tashkeel_weight: Number(e.target.value) || 0.25 })}
              />
              <Input
                label="حد ممتاز (%)"
                type="number"
                value={rules.min_excellent}
                onChange={(e) => setRules({ ...rules, min_excellent: Number(e.target.value) || 90 })}
              />
              <Input
                label="حد جيد جداً (%)"
                type="number"
                value={rules.min_very_good}
                onChange={(e) => setRules({ ...rules, min_very_good: Number(e.target.value) || 80 })}
              />
              <Input
                label="حد جيد (%)"
                type="number"
                value={rules.min_good}
                onChange={(e) => setRules({ ...rules, min_good: Number(e.target.value) || 70 })}
              />
              <Input
                label="حد مقبول (%)"
                type="number"
                value={rules.min_acceptable}
                onChange={(e) => setRules({ ...rules, min_acceptable: Number(e.target.value) || 55 })}
              />
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
