import { useEffect, useState } from 'react';
import { Award, Check, HelpCircle, X } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { quranApi } from '../services/quran.api';
import { teacherApi } from '../services/teacher.api';
import type { ExamDifficulty, ExamQuestion, QuestionResult, SurahMeta } from '../types';
import { Badge, Button, Card } from './ui';

export function SurahExamModal({
  studentId,
  studentName,
  surahNumber,
  surahName,
  onClose,
  onSaved,
}: {
  studentId: number;
  studentName: string;
  surahNumber: number;
  surahName: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [activeSurahNumber, setActiveSurahNumber] = useState<number>(surahNumber);
  const [activeSurahName, setActiveSurahName] = useState<string>(surahName);
  const [difficulty, setDifficulty] = useState<ExamDifficulty>('medium');
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, QuestionResult>>({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    quranApi.listSurahs().then((r) => setSurahs(r.surahs)).catch(() => {});
  }, []);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const res = await teacherApi.generateExam({
        student_id: studentId,
        surah_number: activeSurahNumber,
        difficulty,
      });
      setQuestions(res.questions);
      const initial: Record<number, QuestionResult> = {};
      for (const q of res.questions) {
        initial[q.ayah_number] = 'correct';
      }
      setAnswers(initial);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر توليد الأسئلة', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (questions.length === 0) return;
    setSubmitting(true);
    try {
      const graded = questions.map((q) => ({
        ...q,
        result: answers[q.ayah_number] ?? 'correct',
      }));
      const res = await teacherApi.submitExam({
        student_id: studentId,
        surah_number: activeSurahNumber,
        difficulty,
        questions: graded,
      });
      showToast(
        `تم حفظ الاختبار بنجاح — الدرجة: ${res.score}% (${res.passed ? 'ناجح' : 'يحتاج إعادة'})`,
        res.passed ? 'success' : 'info'
      );
      onSaved();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ نتيجة الاختبار', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-[#D97706] flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-slate-900">اختبار سورة {activeSurahName}</h3>
              <p className="text-xs text-slate-500">الطالب: {studentName}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {surahs.length > 0 && (
          <div className="space-y-1">
            <label className="block text-sm font-semibold text-slate-700">اختر السورة للاختبار (اللوح أو الماضي أو أي سورة)</label>
            <select
              value={activeSurahNumber}
              onChange={(e) => {
                const num = Number(e.target.value);
                setActiveSurahNumber(num);
                setActiveSurahName(surahs.find((s) => s.number === num)?.name_ar ?? `سورة ${num}`);
                setQuestions([]);
              }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-slate-900"
            >
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {s.number}. {s.name_ar}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-2">
          <label className="block text-sm font-semibold text-slate-700">اختر مستوى الصعوبة</label>
          <div className="grid grid-cols-3 gap-3">
            {(
              [
                { id: 'easy', label: 'سهل', desc: '4 مواضع • أول 4 كلمات' },
                { id: 'medium', label: 'متوسط', desc: '5 مواضع • أول 3 كلمات' },
                { id: 'hard', label: 'صعب', desc: '7 مواضع • أول كلمتين' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDifficulty(item.id)}
                className={`rounded-xl border p-3 text-right transition cursor-pointer ${
                  difficulty === item.id
                    ? 'border-[#065F46] bg-emerald-50 text-emerald-950'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="font-bold text-sm">{item.label}</div>
                <div className="text-xs text-slate-500 mt-0.5">{item.desc}</div>
              </button>
            ))}
          </div>
          <div className="pt-2">
            <Button onClick={handleGenerate} disabled={loading} variant="gold" className="w-full">
              {loading ? 'جاري توليد الأسئلة...' : 'توليد أسئلة الاختبار'}
            </Button>
          </div>
        </div>

        {questions.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            {questions.map((q, idx) => {
              const current = answers[q.ayah_number] ?? 'correct';
              return (
                <div
                  key={q.ayah_number}
                  className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-slate-50/60"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant="emerald">
                      السؤال {idx + 1} • آية رقم {q.ayah_number}
                    </Badge>
                  </div>
                  <p className="text-lg font-bold text-slate-900 leading-loose">{q.prompt_text}</p>
                  <p className="text-xs text-slate-500 bg-white rounded-lg p-2.5 border border-slate-100">
                    النص الكامل للمعلم: {q.full_ayah}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(
                      [
                        { val: 'correct', label: 'صحيح', icon: Check, active: 'bg-emerald-600 text-white border-emerald-600' },
                        { val: 'hesitation', label: 'تردد', icon: HelpCircle, active: 'bg-amber-500 text-white border-amber-500' },
                        { val: 'wrong', label: 'خطأ', icon: X, active: 'bg-red-600 text-white border-red-600' },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const isActive = current === opt.val;
                      return (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [q.ayah_number]: opt.val }))
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition ${
                            isActive
                              ? opt.active
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div className="flex justify-end gap-3 pt-2">
              <Button variant="secondary" onClick={onClose}>
                إلغاء
              </Button>
              <Button onClick={handleSubmit} disabled={submitting}>
                {submitting ? 'جاري الحفظ...' : 'اعتماد وحفظ نتيجة الاختبار'}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
