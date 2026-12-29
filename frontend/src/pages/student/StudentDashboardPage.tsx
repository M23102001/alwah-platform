import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, BookOpen, CheckCircle2, Sparkles, TrendingUp } from 'lucide-react';
import { HomeBannerCarousel } from '../../components/HomeBannerCarousel';
import { NextClassPanel } from '../../components/NextClassPanel';
import { PlacementExamModal } from '../../components/PlacementExamModal';
import { Badge, Button, Card, Skeleton } from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { studentApi, type StudentOverviewResponse } from '../../services/student.api';

export function StudentDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, refreshUser } = useAuth();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [data, setData] = useState<StudentOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPlacement, setShowPlacement] = useState(false);

  const loadOverview = () => {
    studentApi
      .getOverview()
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOverview();
  }, []);

  useEffect(() => {
    if (searchParams.get('placement') === '1' && user?.currentSurah && user.currentSurah < 114) {
      setShowPlacement(true);
    }
  }, [searchParams, user]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {loading || !data ? (
          <div className="space-y-4">
            <Skeleton className="h-24 w-full" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
              <Skeleton className="h-28" />
            </div>
          </div>
        ) : (
          <>
            <div className="islamic-pattern-bg rounded-2xl p-6 sm:p-7 text-white border border-[#C9A14A]/30 shadow-lg">
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#C9A14A]/18 border border-[#E6C574]/30 text-[11px] font-semibold text-[#F1D99B] tabular-nums">
                    {isAr ? 'كود الطالب' : 'Student Code'}: {data.profile.student_code}
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                    {isAr ? `أهلاً بك يا ${data.profile.name}` : `Welcome, ${data.profile.name}`}
                  </h1>
                  <p className="text-xs sm:text-sm text-emerald-100/80">
                    {data.profile.class_name ?? (isAr ? 'غير مسجل بحلقة' : 'No class assigned')} •{' '}
                    {isAr ? 'المعلم' : 'Teacher'}: {data.profile.teacher_name ?? (isAr ? 'غير محدد' : 'Not assigned')}
                  </p>
                </div>
                <div className="rounded-xl bg-black/20 backdrop-blur-xs px-5 py-3 border border-[#E6C574]/25 text-center">
                  <div className="text-[11px] text-emerald-100/75">{isAr ? 'السورة الحالية' : 'Current Surah'}</div>
                  <div className="text-lg font-bold text-[#E6C574] mt-0.5">
                    {data.profile.current_surah_name ?? `${isAr ? 'سورة' : 'Surah'} ${data.profile.current_surah}`}
                  </div>
                </div>
              </div>
            </div>

            <HomeBannerCarousel />
            <NextClassPanel />

            {user?.currentSurah && user.currentSurah < 114 && !user.placementCompleted && (
              <Card className="p-4 bg-[#C9A14A]/10 border-[#C9A14A]/35 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#C9A14A] text-[#051B14] flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-[#0F1B17] dark:text-[#F3F1EA] text-sm">
                      {isAr ? 'اختبار تحديد المستوى القرآني متاح لك الآن' : 'Your Quran Placement Test is Ready'}
                    </div>
                    <div className="text-xs text-[#5E6D67] dark:text-[#B8C7C0]">
                      {isAr
                        ? `من سورة ${data.profile.current_surah_name ?? user.currentSurah} إلى سورة الناس`
                        : `From ${data.profile.current_surah_name ?? user.currentSurah} to An-Nas`}
                    </div>
                  </div>
                </div>
                <Button variant="gold" size="sm" onClick={() => setShowPlacement(true)}>
                  {isAr ? 'بدء اختبار تحديد المستوى' : 'Start Placement Test'}
                </Button>
              </Card>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="p-5 flex items-center justify-between relative overflow-hidden">
                <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-l from-emerald-600/80 to-transparent" />
                <div>
                  <div className="text-xs font-medium text-[#5E6D67] dark:text-[#8FA39B]">
                    {isAr ? 'السور المجتازة بالاختبار' : 'Surahs Passed'}
                  </div>
                  <div className="text-3xl font-extrabold text-[#064E3B] dark:text-emerald-300 mt-1 tabular-nums">
                    {data.stats.completed_surahs}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-[#065F46] dark:text-emerald-300 ring-1 ring-emerald-500/20 flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
              </Card>

              <Card className="p-5 flex items-center justify-between relative overflow-hidden">
                <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-l from-[#C9A14A]/90 to-transparent" />
                <div>
                  <div className="text-xs font-medium text-[#5E6D67] dark:text-[#8FA39B]">
                    {isAr ? 'معدل التقدير العام' : 'Average Grade'}
                  </div>
                  <div className="text-3xl font-extrabold text-[#9A7220] dark:text-[#E6C574] mt-1 tabular-nums">
                    {data.stats.average_score}%
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-[#C9A14A]/12 text-[#9A7220] dark:text-[#E6C574] ring-1 ring-[#C9A14A]/25 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </Card>

              <Card className="p-5 flex items-center justify-between relative overflow-hidden">
                <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-l from-slate-500/50 to-transparent" />
                <div>
                  <div className="text-xs font-medium text-[#5E6D67] dark:text-[#8FA39B]">
                    {isAr ? 'إجمالي أيام التسميع' : 'Total Recitation Days'}
                  </div>
                  <div className="text-3xl font-extrabold text-[#0F1B17] dark:text-[#F3F1EA] mt-1 tabular-nums">
                    {data.stats.total_recitations}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-slate-500/10 text-slate-700 dark:text-slate-200 ring-1 ring-slate-500/20 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
              </Card>
            </div>

            {data.latest_recitation && (
              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/6 dark:border-emerald-200/10">
                  <h2 className="text-base font-bold text-[#0F1B17] dark:text-[#F3F1EA] flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#065F46] dark:text-emerald-400" />
                    <span className="tabular-nums">
                      {isAr ? `آخر تسميع مسجل (${data.latest_recitation.date})` : `Latest Recitation (${data.latest_recitation.date})`}
                    </span>
                  </h2>
                  <Badge variant="emerald">{data.latest_recitation.lawh_grade}</Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                  <div className="rounded-xl bg-emerald-500/[0.07] border border-emerald-500/25 p-3.5">
                    <div className="text-[11px] text-[#065F46] dark:text-emerald-300 font-bold">{isAr ? 'اللوح (الحفظ الجديد)' : 'Lawh (New)'}</div>
                    <div className="font-bold text-[#0F1B17] dark:text-[#F3F1EA] mt-1">
                      {data.latest_recitation.lawh_surah_name}
                    </div>
                    <div className="text-xs text-[#5E6D67] dark:text-[#8FA39B] tabular-nums">
                      {isAr ? `آية ${data.latest_recitation.lawh_from} – ${data.latest_recitation.lawh_to}` : `Ayah ${data.latest_recitation.lawh_from} – ${data.latest_recitation.lawh_to}`}
                    </div>
                  </div>

                  {data.latest_recitation.madi1_surah && (
                    <div className="rounded-xl bg-[#C9A14A]/[0.08] border border-[#C9A14A]/25 p-3.5">
                      <div className="text-[11px] text-[#9A7220] dark:text-[#E6C574] font-bold">{isAr ? 'ماضي 1' : 'Madi 1'}</div>
                      <div className="font-bold text-[#0F1B17] dark:text-[#F3F1EA] mt-1">
                        {data.latest_recitation.madi1_surah_name}
                      </div>
                      <div className="text-xs text-[#5E6D67] dark:text-[#8FA39B] tabular-nums">
                        {data.latest_recitation.madi1_from} - {data.latest_recitation.madi1_to} • {data.latest_recitation.madi1_grade}
                      </div>
                    </div>
                  )}

                  {data.latest_recitation.madi2_surah && (
                    <div className="rounded-xl bg-[#C9A14A]/[0.08] border border-[#C9A14A]/25 p-3.5">
                      <div className="text-[11px] text-[#9A7220] dark:text-[#E6C574] font-bold">{isAr ? 'ماضي 2' : 'Madi 2'}</div>
                      <div className="font-bold text-[#0F1B17] dark:text-[#F3F1EA] mt-1">
                        {data.latest_recitation.madi2_surah_name}
                      </div>
                      <div className="text-xs text-[#5E6D67] dark:text-[#8FA39B] tabular-nums">
                        {data.latest_recitation.madi2_from} - {data.latest_recitation.madi2_to} • {data.latest_recitation.madi2_grade}
                      </div>
                    </div>
                  )}

                  {data.latest_recitation.madi3_surah && (
                    <div className="rounded-xl bg-[#C9A14A]/[0.08] border border-[#C9A14A]/25 p-3.5">
                      <div className="text-[11px] text-[#9A7220] dark:text-[#E6C574] font-bold">{isAr ? 'ماضي 3' : 'Madi 3'}</div>
                      <div className="font-bold text-[#0F1B17] dark:text-[#F3F1EA] mt-1">
                        {data.latest_recitation.madi3_surah_name}
                      </div>
                      <div className="text-xs text-[#5E6D67] dark:text-[#8FA39B] tabular-nums">
                        {data.latest_recitation.madi3_from} - {data.latest_recitation.madi3_to} • {data.latest_recitation.madi3_grade}
                      </div>
                    </div>
                  )}
                </div>

                {(data.latest_recitation.next_surah ||
                  data.latest_recitation.next_madi1_surah ||
                  data.latest_recitation.next_madi2_surah ||
                  data.latest_recitation.next_madi3_surah ||
                  data.latest_recitation.next_assignment) && (
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-4 space-y-2.5">
                    <div className="text-sm font-extrabold text-[#065F46] dark:text-emerald-300">
                      {isAr ? 'المطلوب منك للحصة القادمة (اللي عليك جديد)' : 'Next Session Assignment'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                      {data.latest_recitation.next_surah && (
                        <div className="p-2.5 rounded-lg bg-white/90 dark:bg-slate-900/70 border border-emerald-200 dark:border-emerald-900">
                          <div className="font-bold text-emerald-700 dark:text-emerald-400">اللوح الجديد</div>
                          <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">
                            {data.latest_recitation.next_surah_name ?? `سورة ${data.latest_recitation.next_surah}`}
                            {data.latest_recitation.next_from && data.latest_recitation.next_to
                              ? ` (${data.latest_recitation.next_from} - ${data.latest_recitation.next_to})`
                              : ''}
                          </div>
                        </div>
                      )}
                      {data.latest_recitation.next_madi1_surah && (
                        <div className="p-2.5 rounded-lg bg-white/90 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-900">
                          <div className="font-bold text-amber-700 dark:text-amber-400">الماضي القريب</div>
                          <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">
                            {data.latest_recitation.next_madi1_surah_name ?? `سورة ${data.latest_recitation.next_madi1_surah}`}
                            {data.latest_recitation.next_madi1_from && data.latest_recitation.next_madi1_to
                              ? ` (${data.latest_recitation.next_madi1_from} - ${data.latest_recitation.next_madi1_to})`
                              : ''}
                          </div>
                        </div>
                      )}
                      {(data.latest_recitation.next_madi2_surah || data.latest_recitation.next_madi2_range_label) && (
                        <div className="p-2.5 rounded-lg bg-white/90 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-900">
                          <div className="font-bold text-amber-700 dark:text-amber-400">الماضي البعيد</div>
                          <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">
                            {data.latest_recitation.next_madi2_range_label ||
                              `${data.latest_recitation.next_madi2_surah_name ?? `سورة ${data.latest_recitation.next_madi2_surah}`} (${data.latest_recitation.next_madi2_from ?? 1} - ${data.latest_recitation.next_madi2_to ?? ''})`}
                          </div>
                        </div>
                      )}
                      {(data.latest_recitation.next_madi3_surah || data.latest_recitation.next_madi3_range_label) && (
                        <div className="p-2.5 rounded-lg bg-white/90 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-900">
                          <div className="font-bold text-amber-700 dark:text-amber-400">الماضي البعيد جداً</div>
                          <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">
                            {data.latest_recitation.next_madi3_range_label ||
                              `${data.latest_recitation.next_madi3_surah_name ?? `سورة ${data.latest_recitation.next_madi3_surah}`} (${data.latest_recitation.next_madi3_from ?? 1} - ${data.latest_recitation.next_madi3_to ?? ''})`}
                          </div>
                        </div>
                      )}
                    </div>
                    {data.latest_recitation.next_assignment && (
                      <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200 pt-1">
                        {data.latest_recitation.next_assignment}
                      </p>
                    )}
                  </div>
                )}

                {data.latest_recitation.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 rounded-xl p-3 border border-slate-200/70 dark:border-slate-700">
                    {isAr ? 'ملاحظة المعلم: ' : 'Teacher Note: '}
                    {data.latest_recitation.notes}
                  </p>
                )}
              </Card>
            )}

            {/* Complete Recitation & Evaluation History */}
            {data.recitations && data.recitations.length > 0 && (
              <Card className="p-6 space-y-4">
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {isAr ? 'سجل التقييمات والتسميع الكامل' : 'Complete Evaluation History'}
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm text-start">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="py-2.5 px-3 font-bold">التاريخ</th>
                        <th className="py-2.5 px-3 font-bold">اللوح</th>
                        <th className="py-2.5 px-3 font-bold">التقدير</th>
                        <th className="py-2.5 px-3 font-bold">الماضي القريب</th>
                        <th className="py-2.5 px-3 font-bold">الماضي البعيد</th>
                        <th className="py-2.5 px-3 font-bold">ملاحظات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.recitations.map((rec) => (
                        <tr key={rec.id}>
                          <td className="py-2.5 px-3 font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {rec.date}
                          </td>
                          <td className="py-2.5 px-3 font-bold">
                            {rec.lawh_surah_name ?? `سورة ${rec.lawh_surah}`} ({rec.lawh_from}-{rec.lawh_to})
                          </td>
                          <td className="py-2.5 px-3">
                            <Badge variant={rec.lawh_grade === 'امتياز' ? 'emerald' : 'gold'}>
                              {rec.lawh_grade}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                            {rec.madi1_surah
                              ? `${rec.madi1_surah_name ?? `سورة ${rec.madi1_surah}`} (${rec.madi1_from}-${rec.madi1_to}) • ${rec.madi1_grade ?? ''}`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                            {rec.madi2_surah
                              ? `${rec.madi2_surah_name ?? `سورة ${rec.madi2_surah}`} (${rec.madi2_from}-${rec.madi2_to}) • ${rec.madi2_grade ?? ''}`
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500">{rec.notes ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            <Card className="p-6 space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {isAr ? 'سجل اختبارات السور' : 'Surah Exams Log'}
              </h2>
              {data.exams.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {isAr ? 'لم يتم تسجيل اختبارات سور بعد.' : 'No surah exams recorded yet.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-start">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="py-3 px-4 font-bold">{isAr ? 'السورة' : 'Surah'}</th>
                        <th className="py-3 px-4 font-bold">{isAr ? 'المستوى' : 'Difficulty'}</th>
                        <th className="py-3 px-4 font-bold">{isAr ? 'الدرجة' : 'Score'}</th>
                        <th className="py-3 px-4 font-bold">{isAr ? 'النتيجة' : 'Result'}</th>
                        <th className="py-3 px-4 font-bold">{isAr ? 'المعلم' : 'Teacher'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.exams.map((ex) => (
                        <tr key={ex.id}>
                          <td className="py-3 px-4 font-bold">
                            {ex.surah_name ?? `${isAr ? 'سورة' : 'Surah'} ${ex.surah_number}`}
                          </td>
                          <td className="py-3 px-4">
                            {ex.difficulty === 'easy'
                              ? isAr
                                ? 'سهل'
                                : 'Easy'
                              : ex.difficulty === 'medium'
                                ? isAr
                                  ? 'متوسط'
                                  : 'Medium'
                                : isAr
                                  ? 'صعب'
                                  : 'Hard'}
                          </td>
                          <td className="py-3 px-4 font-bold">{ex.score}%</td>
                          <td className="py-3 px-4">
                            <Badge variant={ex.passed ? 'emerald' : 'red'}>
                              {ex.passed ? (isAr ? 'ناجح' : 'Passed') : isAr ? 'إعادة' : 'Retry'}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-slate-500">{ex.teacher_name ?? '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        )}
      </div>

      {showPlacement && (user?.currentSurah || data?.profile.current_surah) && (
        <PlacementExamModal
          fromSurah={user?.currentSurah ?? data?.profile.current_surah ?? 114}
          onCompleted={() => {
            void refreshUser();
            loadOverview();
          }}
          onClose={() => {
            setShowPlacement(false);
            if (searchParams.get('placement')) {
              searchParams.delete('placement');
              setSearchParams(searchParams, { replace: true });
            }
          }}
        />
      )}
    </DashboardLayout>
  );
}
