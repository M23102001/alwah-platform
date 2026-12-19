import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, BookOpen, CheckCircle2, Sparkles, TrendingUp } from 'lucide-react';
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
            <Card className="p-6 islamic-pattern-bg text-white border-none">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-amber-300 font-bold">
                    {isAr ? 'كود الطالب' : 'Student Code'}: {data.profile.student_code}
                  </div>
                  <h1 className="text-2xl font-extrabold mt-1">
                    {isAr ? `أهلاً بك يا ${data.profile.name}` : `Welcome, ${data.profile.name}`}
                  </h1>
                  <p className="text-sm text-emerald-100 mt-1">
                    {data.profile.class_name ?? (isAr ? 'غير مسجل بحلقة' : 'No class assigned')} •{' '}
                    {isAr ? 'المعلم' : 'Teacher'}:{' '}
                    {data.profile.teacher_name ?? (isAr ? 'غير محدد' : 'Not assigned')}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 backdrop-blur-xs px-5 py-3 border border-white/15 text-center">
                  <div className="text-xs text-emerald-100">
                    {isAr ? 'السورة الحالية' : 'Current Surah'}
                  </div>
                  <div className="text-xl font-extrabold text-amber-300 mt-0.5">
                    {data.profile.current_surah_name ?? `${isAr ? 'سورة' : 'Surah'} ${data.profile.current_surah}`}
                  </div>
                </div>
              </div>
            </Card>

            {user?.currentSurah && user.currentSurah < 114 && !user.placementCompleted && (
              <Card className="p-4 bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#D97706] text-white flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-amber-950 dark:text-amber-200 text-sm">
                      {isAr
                        ? 'اختبار تحديد المستوى القرآني متاح لك الآن'
                        : 'Your Quran Placement Test is Ready'}
                    </div>
                    <div className="text-xs text-amber-800 dark:text-amber-300">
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
              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {isAr ? 'السور المجتازة بالاختبار' : 'Surahs Passed'}
                  </div>
                  <div className="text-3xl font-extrabold text-[#065F46] dark:text-emerald-400 mt-1">
                    {data.stats.completed_surahs}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-[#065F46] dark:text-emerald-400 flex items-center justify-center">
                  <Award className="w-6 h-6" />
                </div>
              </Card>

              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {isAr ? 'معدل التقدير العام' : 'Average Grade'}
                  </div>
                  <div className="text-3xl font-extrabold text-[#D97706] mt-1">
                    {data.stats.average_score}%
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950 text-[#D97706] flex items-center justify-center">
                  <TrendingUp className="w-6 h-6" />
                </div>
              </Card>

              <Card className="p-5 flex items-center justify-between">
                <div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {isAr ? 'إجمالي أيام التسميع' : 'Total Recitation Days'}
                  </div>
                  <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                    {data.stats.total_recitations}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
                  <BookOpen className="w-6 h-6" />
                </div>
              </Card>
            </div>

            {data.latest_recitation && (
              <Card className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#065F46]" />
                    آخر تسميع مسجل ({data.latest_recitation.date})
                  </h2>
                  <Badge variant="emerald">{data.latest_recitation.lawh_grade}</Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5">
                    <div className="text-xs text-emerald-800 font-bold">اللوح (الحفظ)</div>
                    <div className="font-bold text-slate-900 mt-1">
                      {data.latest_recitation.lawh_surah_name}
                    </div>
                    <div className="text-xs text-slate-600">
                      من آية {data.latest_recitation.lawh_from} إلى {data.latest_recitation.lawh_to}
                    </div>
                  </div>

                  {data.latest_recitation.madi1_surah && (
                    <div className="rounded-xl bg-amber-50/50 border border-amber-200 p-3.5">
                      <div className="text-xs text-amber-800 font-bold">ماضي 1</div>
                      <div className="font-bold text-slate-900 mt-1">
                        {data.latest_recitation.madi1_surah_name}
                      </div>
                      <div className="text-xs text-slate-600">
                        {data.latest_recitation.madi1_from} - {data.latest_recitation.madi1_to} •{' '}
                        {data.latest_recitation.madi1_grade}
                      </div>
                    </div>
                  )}

                  {data.latest_recitation.madi2_surah && (
                    <div className="rounded-xl bg-amber-50/50 border border-amber-200 p-3.5">
                      <div className="text-xs text-amber-800 font-bold">ماضي 2</div>
                      <div className="font-bold text-slate-900 mt-1">
                        {data.latest_recitation.madi2_surah_name}
                      </div>
                      <div className="text-xs text-slate-600">
                        {data.latest_recitation.madi2_from} - {data.latest_recitation.madi2_to} •{' '}
                        {data.latest_recitation.madi2_grade}
                      </div>
                    </div>
                  )}

                  {data.latest_recitation.madi3_surah && (
                    <div className="rounded-xl bg-amber-50/50 border border-amber-200 p-3.5">
                      <div className="text-xs text-amber-800 font-bold">ماضي 3</div>
                      <div className="font-bold text-slate-900 mt-1">
                        {data.latest_recitation.madi3_surah_name}
                      </div>
                      <div className="text-xs text-slate-600">
                        {data.latest_recitation.madi3_from} - {data.latest_recitation.madi3_to} •{' '}
                        {data.latest_recitation.madi3_grade}
                      </div>
                    </div>
                  )}
                </div>

                {data.latest_recitation.next_assignment && (
                  <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 rounded-xl p-3 border border-emerald-200 dark:border-emerald-800">
                    {isAr ? 'الجديد المطلوب للحصة القادمة: ' : 'Next Assignment: '}
                    {data.latest_recitation.next_assignment}
                  </p>
                )}

                {data.latest_recitation.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 rounded-xl p-3 border border-slate-200/70 dark:border-slate-700">
                    {isAr ? 'ملاحظة المعلم: ' : 'Teacher Note: '}
                    {data.latest_recitation.notes}
                  </p>
                )}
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
