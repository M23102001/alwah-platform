import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Sparkles, X } from 'lucide-react';
import { Badge, Button, Card, Skeleton } from './ui';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { useToast } from '../hooks/useToast';
import { studentApi } from '../services/student.api';
import type { PlacementQuestion } from '../types';

export function PlacementExamModal({
  fromSurah,
  onCompleted,
  onClose,
}: {
  fromSurah: number;
  onCompleted: () => void;
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [fromName, setFromName] = useState('');
  const [toName, setToName] = useState('الناس');
  const [questions, setQuestions] = useState<PlacementQuestion[]>([]);
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [result, setResult] = useState<{
    score: number;
    correct_count: number;
    total_questions: number;
    level_label: string;
  } | null>(null);

  useEffect(() => {
    setLoading(true);
    studentApi
      .generatePlacementExam(fromSurah)
      .then((res) => {
        setFromName(res.from_surah_name);
        setToName(res.to_surah_name);
        setQuestions(res.questions);
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'تعذر تجهيز اختبار تحديد المستوى', 'error');
      })
      .finally(() => setLoading(false));
  }, [fromSurah, showToast]);

  const allAnswered = questions.length > 0 && questions.every((q) => selected[q.id] !== undefined);

  const handleSubmit = async () => {
    if (!allAnswered) {
      showToast(isAr ? 'يرجى الإجابة على جميع الأسئلة' : 'Please answer all questions', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await studentApi.submitPlacementExam({
        from_surah: fromSurah,
        answers: questions.map((q) => ({
          correct_index: q.correct_index,
          selected_index: selected[q.id]!,
        })),
      });
      setResult(res);
      showToast(isAr ? 'تم إتمام اختبار تحديد المستوى بنجاح' : 'Placement test completed');
      onCompleted();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ النتيجة', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <Card className="w-full max-w-2xl p-6 space-y-5 my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#065F46] text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {isAr ? 'اختبار تقييم المستوى القرآني' : 'Quran Placement Assessment'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAr
                  ? `نطاق التقييم: من سورة ${fromName || fromSurah} إلى سورة ${toName}`
                  : `Assessment Range: Surah ${fromName || fromSurah} to Surah ${toName}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : result ? (
          <div className="text-center space-y-4 py-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950 text-[#065F46] dark:text-emerald-400 flex items-center justify-center mx-auto">
              <Award className="w-8 h-8" />
            </div>
            <div className="text-3xl font-extrabold text-[#065F46] dark:text-emerald-400">
              {result.score}%
            </div>
            <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
              {isAr
                ? `أجبت إجابة صحيحة على ${result.correct_count} من ${result.total_questions} أسئلة`
                : `You answered ${result.correct_count} out of ${result.total_questions} correctly`}
            </div>
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-900 dark:text-amber-200">
              {result.level_label}
            </div>
            <Button onClick={onClose} className="w-full">
              {isAr ? 'الدخول إلى لوحة الطالب' : 'Go to Student Dashboard'}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/60 dark:bg-slate-800/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#065F46] dark:text-emerald-400">
                    {isAr ? `سؤال ${idx + 1} من ${questions.length}` : `Question ${idx + 1} of ${questions.length}`}
                  </span>
                  <Badge variant="gold">{q.surah_name}</Badge>
                </div>

                <div className="text-sm font-bold text-slate-800 dark:text-slate-100">{q.prompt}</div>
                <div
                  className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-base font-bold text-slate-900 dark:text-white leading-loose"
                  dir="rtl"
                >
                  {q.ayah_text}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = selected[q.id] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => setSelected((prev) => ({ ...prev, [q.id]: optIdx }))}
                        dir="rtl"
                        className={`p-3 rounded-xl border text-start text-sm font-semibold transition cursor-pointer ${
                          isSelected
                            ? 'border-[#065F46] bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 ring-2 ring-emerald-700/20'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                {isAr ? 'تأجيل الاختبار الآن' : 'Skip for now'}
              </Button>
              <Button type="button" onClick={handleSubmit} disabled={!allAnswered || submitting}>
                <CheckCircle2 className="w-4 h-4" />
                {submitting
                  ? isAr
                    ? 'جاري التصحيح...'
                    : 'Grading...'
                  : isAr
                    ? 'اعتماد الإجابات وعرض المستوى'
                    : 'Submit & View Level'}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
