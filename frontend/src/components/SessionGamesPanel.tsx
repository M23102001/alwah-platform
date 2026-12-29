import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Brain,
  CheckCircle2,
  Gamepad2,
  Grid3X3,
  Languages,
  Lightbulb,
  ListOrdered,
  MessageSquarePlus,
  Palette,
  Puzzle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Type,
  Users,
  XCircle,
} from 'lucide-react';
import {
  AQEEDAH_QUESTIONS,
  ARABIC_QUESTIONS,
  IQ_QUESTIONS,
  PROPHETS_QUESTIONS,
  PUZZLE_PAIRS,
  SURAHS_QUESTIONS,
  TAJWEED_QUESTIONS,
  WORD_CHAIN_TOPICS,
  type QuizQuestion,
} from '../data/gameQuestions';
import {
  ARABIC_LETTERS,
  AYAH_ORDER_PUZZLES,
  EXTRA_PUZZLE_PAIRS,
  KIDS_FUN_QUESTIONS,
  TAJWEED_RULE_LABELS,
  TAJWEED_SPOT_ITEMS,
  type TajweedSpotItem,
} from '../data/kidsGameData';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { Badge, Button, Card } from './ui';

export interface GameParticipant {
  peerId: string;
  name: string;
  role: string;
  isLocal?: boolean;
}

type GameId =
  | 'kids_quiz'
  | 'arabic_letters'
  | 'ayah_order'
  | 'tajweed_color'
  | 'puzzle'
  | 'xo'
  | 'buzzer'
  | 'wordchain'
  | 'aqeedah'
  | 'tajweed'
  | 'prophets'
  | 'surahs'
  | 'arabic'
  | 'iq';

function playChime(kind: 'win' | 'wrong' | 'tap') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (kind === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.09);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.42);
      osc.start();
      osc.stop(ctx.currentTime + 0.43);
    } else if (kind === 'wrong') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(180, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.start();
      osc.stop(ctx.currentTime + 0.24);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, ctx.currentTime);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.start();
      osc.stop(ctx.currentTime + 0.09);
    }
    window.setTimeout(() => void ctx.close().catch(() => {}), 500);
  } catch {
    // AudioContext blocked or unsupported
  }
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

function pickShuffledQuestions(bank: QuizQuestion[], count = 8, seenSet?: Set<number>): QuizQuestion[] {
  let poolIndices = bank.map((_, i) => i);
  if (seenSet) {
    const unseen = poolIndices.filter((i) => !seenSet.has(i));
    if (unseen.length >= count) {
      poolIndices = unseen;
    } else if (unseen.length > 0) {
      seenSet.clear();
      const rest = shuffleArray(bank.map((_, i) => i).filter((i) => !unseen.includes(i)));
      poolIndices = [...unseen, ...rest.slice(0, count - unseen.length)];
    } else {
      seenSet.clear();
    }
  }
  const chosenIndices = shuffleArray(poolIndices).slice(0, Math.min(count, bank.length));
  chosenIndices.forEach((i) => seenSet?.add(i));

  return chosenIndices.map((idx) => {
    const item = bank[idx]!;
    const correctText = item.options[item.answer]!;
    const shuffledOptions = shuffleArray(item.options);
    return { ...item, options: shuffledOptions, answer: shuffledOptions.indexOf(correctText) };
  });
}

interface PuzzleCard {
  id: number;
  pairId: number;
  text: string;
}

const ALL_PUZZLE_PAIRS: Array<[string, string]> = [...PUZZLE_PAIRS, ...EXTRA_PUZZLE_PAIRS];

function buildShuffledCards(): PuzzleCard[] {
  const chosen = shuffleArray(ALL_PUZZLE_PAIRS).slice(0, 6);
  const raw: PuzzleCard[] = [];
  chosen.forEach(([a, b], idx) => {
    raw.push({ id: idx * 2, pairId: idx, text: a });
    raw.push({ id: idx * 2 + 1, pairId: idx, text: b });
  });
  return shuffleArray(raw);
}

const XO_WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkXOWinner(board: Array<'X' | 'O' | null>): 'X' | 'O' | 'draw' | null {
  for (const [a, b, c] of XO_WIN_LINES) {
    if (board[a!] && board[a!] === board[b!] && board[a!] === board[c!]) {
      return board[a!] ?? null;
    }
  }
  return board.every((cell) => cell !== null) ? 'draw' : null;
}

// ── 1. Bilingual Kids Quiz (Stars + Streaks + Chimes) ───────────────────────
function KidsBilingualQuizGame({
  isAr,
  isModerator,
  remoteEvent,
  onEmit,
  onAwardStar,
}: {
  isAr: boolean;
  isModerator: boolean;
  remoteEvent?: { id: number; data: Record<string, unknown> } | null;
  onEmit?: (data: Record<string, unknown>) => void;
  onAwardStar?: (n: number) => void;
}) {
  const [order, setOrder] = useState<number[]>(() => shuffleArray(KIDS_FUN_QUESTIONS.map((_, i) => i)).slice(0, 8));
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [finished, setFinished] = useState(false);

  const qIdx = order[idx] ?? 0;
  const item = KIDS_FUN_QUESTIONS[qIdx]!;
  const opts = isAr ? item.options : item.optionsEn;

  useEffect(() => {
    if (!remoteEvent) return;
    const d = remoteEvent.data;
    if (d.kind === 'quiz' && d.gameId === 'kids_quiz') {
      if (Array.isArray(d.order)) setOrder(d.order as number[]);
      if (typeof d.idx === 'number') setIdx(d.idx);
      setSelected(typeof d.selected === 'number' ? d.selected : null);
      if (typeof d.score === 'number') setScore(d.score);
      if (typeof d.finished === 'boolean') setFinished(d.finished);
    }
  }, [remoteEvent?.id]);

  const handlePick = (optIdx: number) => {
    if (selected !== null) return;
    setSelected(optIdx);
    const right = optIdx === item.answer;
    const nextScore = right ? score + 1 : score;
    setScore(nextScore);
    setStreak(right ? streak + 1 : 0);
    if (right) {
      playChime('win');
      onAwardStar?.(1);
    } else {
      playChime('wrong');
    }
    onEmit?.({ kind: 'quiz', gameId: 'kids_quiz', order, idx, selected: optIdx, score: nextScore, finished: false });
  };

  const next = () => {
    if (idx + 1 >= order.length) {
      setFinished(true);
      onEmit?.({ kind: 'quiz', gameId: 'kids_quiz', order, idx, selected: null, score, finished: true });
    } else {
      const nextIdx = idx + 1;
      setIdx(nextIdx);
      setSelected(null);
      onEmit?.({ kind: 'quiz', gameId: 'kids_quiz', order, idx: nextIdx, selected: null, score, finished: false });
    }
  };

  const reset = () => {
    const fresh = shuffleArray(KIDS_FUN_QUESTIONS.map((_, i) => i)).slice(0, 8);
    setOrder(fresh);
    setIdx(0);
    setSelected(null);
    setScore(0);
    setStreak(0);
    setFinished(false);
    if (isModerator || !onEmit) {
      onEmit?.({ kind: 'quiz', gameId: 'kids_quiz', order: fresh, idx: 0, selected: null, score: 0, finished: false });
    }
  };

  if (finished) {
    return (
      <div className="text-center py-6 space-y-3">
        <Trophy className="w-12 h-12 mx-auto text-amber-400" />
        <h3 className="text-xl font-extrabold text-[#065F46] dark:text-emerald-400">
          {isAr ? 'ممتاز يا بطل! انتهت المسابقة 🌟' : 'Awesome Job! Quiz Complete 🌟'}
        </h3>
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
          {isAr ? `النتيجة: ${score} / ${order.length}` : `Score: ${score} / ${order.length}`}
        </p>
        <Button type="button" onClick={reset}>
          <RotateCcw className="w-4 h-4" />
          {isAr ? 'جولة جديدة' : 'Play Again'}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <Badge variant="emerald">
          {isAr ? `سؤال ${idx + 1} / ${order.length}` : `Question ${idx + 1} / ${order.length}`}
        </Badge>
        <div className="flex items-center gap-2">
          {streak >= 2 && <Badge variant="gold">🔥 {streak}</Badge>}
          <Badge variant="gold">
            <Star className="w-3 h-3 inline me-1" />
            {score}
          </Badge>
          <Button type="button" size="sm" variant="secondary" onClick={reset}>
            <RotateCcw className="w-3.5 h-3.5" />
            {isAr ? 'تبديل' : 'Shuffle'}
          </Button>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-amber-50 dark:from-emerald-950/40 dark:to-amber-950/20 border-2 border-emerald-200 dark:border-emerald-800 space-y-1">
        <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
          {isAr ? item.q : item.qEn}
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400">{isAr ? item.qEn : item.q}</div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {opts.map((opt, optIdx) => {
          const isCorrect = selected !== null && optIdx === item.answer;
          const isWrong = selected === optIdx && optIdx !== item.answer;
          return (
            <button
              key={optIdx}
              type="button"
              onClick={() => handlePick(optIdx)}
              className={`p-3.5 rounded-xl border-2 text-start text-sm font-extrabold transition cursor-pointer flex items-center justify-between gap-2 ${
                isCorrect
                  ? 'bg-emerald-600 text-white border-emerald-500 scale-[1.01]'
                  : isWrong
                  ? 'bg-rose-600 text-white border-rose-500'
                  : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border-slate-200 dark:border-slate-700 hover:border-amber-400'
              }`}
            >
              <span>{opt}</span>
              {isCorrect && <CheckCircle2 className="w-5 h-5 shrink-0" />}
              {isWrong && <XCircle className="w-5 h-5 shrink-0" />}
            </button>
          );
        })}
      </div>

      {selected !== null && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/60 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold text-amber-900 dark:text-amber-200">
            {isAr ? item.explanation : item.explanationEn}
          </div>
          <Button type="button" size="sm" onClick={next}>
            {idx + 1 >= order.length ? (isAr ? 'النتيجة' : 'Results') : isAr ? 'التالي' : 'Next'}
          </Button>
        </div>
      )}
    </div>
  );
}

// ── 2. Arabic Letters Explorer & Mini Challenge (For Kids & Non-Natives) ────
function ArabicLettersGame({
  isAr,
  remoteEvent,
  onEmit,
  onAwardStar,
}: {
  isAr: boolean;
  remoteEvent?: { id: number; data: Record<string, unknown> } | null;
  onEmit?: (data: Record<string, unknown>) => void;
  onAwardStar?: (n: number) => void;
}) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [quizMode, setQuizMode] = useState(false);
  const [targetIdx, setTargetIdx] = useState(() => Math.floor(Math.random() * ARABIC_LETTERS.length));
  const [feedback, setFeedback] = useState<'none' | 'right' | 'wrong'>('none');

  const card = ARABIC_LETTERS[selectedIdx]!;
  const target = ARABIC_LETTERS[targetIdx]!;

  useEffect(() => {
    if (!remoteEvent) return;
    const d = remoteEvent.data;
    if (d.kind === 'arabic_letters') {
      if (typeof d.selectedIdx === 'number') setSelectedIdx(d.selectedIdx);
      if (typeof d.quizMode === 'boolean') setQuizMode(d.quizMode);
      if (typeof d.targetIdx === 'number') setTargetIdx(d.targetIdx);
    }
  }, [remoteEvent?.id]);

  const quizChoices = useMemo(() => {
    const distractors = shuffleArray(ARABIC_LETTERS.map((_, i) => i).filter((i) => i !== targetIdx)).slice(0, 3);
    return shuffleArray([targetIdx, ...distractors]);
  }, [targetIdx]);

  const selectLetter = (i: number) => {
    playChime('tap');
    setSelectedIdx(i);
    onEmit?.({ kind: 'arabic_letters', selectedIdx: i, quizMode, targetIdx });
  };

  const nextChallenge = () => {
    const nextT = Math.floor(Math.random() * ARABIC_LETTERS.length);
    setTargetIdx(nextT);
    setFeedback('none');
    onEmit?.({ kind: 'arabic_letters', selectedIdx, quizMode: true, targetIdx: nextT });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant="emerald">
          {isAr ? 'حروف الهجاء وأشكالها (28 حرفاً)' : '28 Arabic Letters & Shapes'}
        </Badge>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={!quizMode ? 'primary' : 'secondary'}
            onClick={() => {
              setQuizMode(false);
              onEmit?.({ kind: 'arabic_letters', selectedIdx, quizMode: false, targetIdx });
            }}
          >
            {isAr ? 'استكشاف الحروف' : 'Explore'}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={quizMode ? 'primary' : 'secondary'}
            onClick={() => {
              setQuizMode(true);
              setFeedback('none');
              onEmit?.({ kind: 'arabic_letters', selectedIdx, quizMode: true, targetIdx });
            }}
          >
            {isAr ? 'تحدي الحرف' : 'Quiz Mode'}
          </Button>
        </div>
      </div>

      {quizMode ? (
        <div className="space-y-3 text-center">
          <div className="p-5 rounded-2xl bg-gradient-to-b from-emerald-50 to-white dark:from-emerald-950/40 dark:to-slate-900 border-2 border-amber-400/60">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'أي حرف يُنطق بهذا الاسم والمثال؟' : 'Which letter matches this name & word?'}
            </p>
            <div className="text-2xl font-extrabold text-[#065F46] dark:text-amber-300 mt-1">
              {isAr ? target.nameAr : `${target.nameEn} (${target.nameAr})`}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              {target.soundHint} • {target.example} ({target.exampleEn})
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" dir="rtl">
            {quizChoices.map((ci) => {
              const l = ARABIC_LETTERS[ci]!;
              return (
                <button
                  key={ci}
                  type="button"
                  onClick={() => {
                    if (ci === targetIdx) {
                      setFeedback('right');
                      playChime('win');
                      onAwardStar?.(1);
                    } else {
                      setFeedback('wrong');
                      playChime('wrong');
                    }
                  }}
                  className={`h-20 rounded-2xl border-2 text-4xl font-extrabold cursor-pointer transition ${
                    feedback === 'right' && ci === targetIdx
                      ? 'bg-emerald-600 text-white border-emerald-500'
                      : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border-slate-200 dark:border-slate-700 hover:border-amber-400'
                  }`}
                >
                  {l.letter}
                </button>
              );
            })}
          </div>

          {feedback !== 'none' && (
            <div className="flex items-center justify-center gap-3">
              <Badge variant={feedback === 'right' ? 'emerald' : 'red'}>
                {feedback === 'right'
                  ? isAr
                    ? 'أحسنت! إجابة صحيحة 🌟'
                    : 'Correct! Great job 🌟'
                  : isAr
                  ? 'حاول مرة أخرى 💪'
                  : 'Try again 💪'}
              </Badge>
              {feedback === 'right' && (
                <Button type="button" size="sm" onClick={nextChallenge}>
                  {isAr ? 'حرف جديد' : 'Next Letter'}
                </Button>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-7 gap-1.5" dir="rtl">
            {ARABIC_LETTERS.map((l, i) => (
              <button
                key={l.letter}
                type="button"
                onClick={() => selectLetter(i)}
                className={`h-11 rounded-xl border text-xl font-extrabold cursor-pointer transition ${
                  selectedIdx === i
                    ? 'bg-[#065F46] text-amber-200 border-[#C59B38] shadow'
                    : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                }`}
              >
                {l.letter}
              </button>
            ))}
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div className="text-center">
              <div className="text-6xl font-extrabold text-[#065F46] dark:text-amber-300">{card.letter}</div>
              <div className="font-extrabold text-sm text-slate-800 dark:text-white mt-1">
                {card.nameAr} — {card.nameEn}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">/{card.soundHint}/</div>
            </div>
            <div className="space-y-2 text-center">
              <div className="grid grid-cols-3 gap-1.5 text-lg font-extrabold" dir="rtl">
                <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] text-slate-400">{isAr ? 'أول' : 'Start'}</div>
                  {card.initial}
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] text-slate-400">{isAr ? 'وسط' : 'Mid'}</div>
                  {card.medial}
                </div>
                <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] text-slate-400">{isAr ? 'آخر' : 'End'}</div>
                  {card.final}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-amber-100/70 dark:bg-amber-950/30 text-sm font-extrabold text-amber-900 dark:text-amber-200">
                {card.example} — <span className="text-xs font-bold">{card.exampleEn}</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ── 3. Ayah Word-Order Builder ──────────────────────────────────────────────
function AyahOrderGame({
  isAr,
  remoteEvent,
  onEmit,
  onAwardStar,
}: {
  isAr: boolean;
  remoteEvent?: { id: number; data: Record<string, unknown> } | null;
  onEmit?: (data: Record<string, unknown>) => void;
  onAwardStar?: (n: number) => void;
}) {
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const puzzle = AYAH_ORDER_PUZZLES[puzzleIdx % AYAH_ORDER_PUZZLES.length]!;
  const [shuffled, setShuffled] = useState<string[]>(() => shuffleArray(puzzle.words));
  const [picked, setPicked] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);

  useEffect(() => {
    if (!remoteEvent) return;
    const d = remoteEvent.data;
    if (d.kind === 'ayah_order') {
      if (typeof d.puzzleIdx === 'number') setPuzzleIdx(d.puzzleIdx);
      if (Array.isArray(d.shuffled)) setShuffled(d.shuffled as string[]);
      if (Array.isArray(d.picked)) setPicked(d.picked as number[]);
      if (typeof d.solved === 'boolean') setSolved(d.solved);
    }
  }, [remoteEvent?.id]);

  const tapWord = (wordIndex: number) => {
    if (solved || picked.includes(wordIndex)) return;
    playChime('tap');
    const nextPicked = [...picked, wordIndex];
    const expected = puzzle.words[nextPicked.length - 1];
    if (shuffled[wordIndex] !== expected) {
      playChime('wrong');
      return;
    }
    const done = nextPicked.length === puzzle.words.length;
    setPicked(nextPicked);
    setSolved(done);
    if (done) {
      playChime('win');
      onAwardStar?.(2);
    }
    onEmit?.({ kind: 'ayah_order', puzzleIdx, shuffled, picked: nextPicked, solved: done });
  };

  const nextAyah = () => {
    const nextIdx = (puzzleIdx + 1) % AYAH_ORDER_PUZZLES.length;
    const nextShuffled = shuffleArray(AYAH_ORDER_PUZZLES[nextIdx]!.words);
    setPuzzleIdx(nextIdx);
    setShuffled(nextShuffled);
    setPicked([]);
    setSolved(false);
    onEmit?.({ kind: 'ayah_order', puzzleIdx: nextIdx, shuffled: nextShuffled, picked: [], solved: false });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant="emerald">
          {isAr ? `رتّب كلمات الآية — ${puzzle.surah}` : `Build the Ayah — ${puzzle.surahEn}`}
        </Badge>
        <Button type="button" size="sm" variant="secondary" onClick={nextAyah}>
          <RotateCcw className="w-3.5 h-3.5" />
          {isAr ? 'آية أخرى' : 'Next Verse'}
        </Button>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {isAr ? 'اضغط على الكلمات بالترتيب الصحيح لبناء الآية الكريمة:' : puzzle.meaningEn}
      </p>

      <div
        className="min-h-[68px] p-3 rounded-2xl border-2 border-dashed border-[#C59B38]/70 bg-amber-50/50 dark:bg-slate-900 flex flex-wrap gap-2 items-center justify-center"
        dir="rtl"
      >
        {picked.length === 0 ? (
          <span className="text-xs text-slate-400">{isAr ? 'ستظهر الكلمات المرتبة هنا...' : 'Tap words below in order...'}</span>
        ) : (
          picked.map((si, pos) => (
            <span
              key={pos}
              className="px-3 py-1.5 rounded-xl bg-[#065F46] text-amber-100 text-lg font-extrabold shadow"
            >
              {shuffled[si]}
            </span>
          ))
        )}
      </div>

      <div className="flex flex-wrap gap-2 justify-center" dir="rtl">
        {shuffled.map((w, i) => {
          const used = picked.includes(i);
          return (
            <button
              key={i}
              type="button"
              disabled={used}
              onClick={() => tapWord(i)}
              className={`px-4 py-2 rounded-xl border-2 text-lg font-extrabold transition cursor-pointer ${
                used
                  ? 'opacity-30 border-slate-300 dark:border-slate-700'
                  : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border-emerald-300 dark:border-emerald-700 hover:border-amber-400'
              }`}
            >
              {w}
            </button>
          );
        })}
      </div>

      {solved && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-center space-y-2">
          <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
            {isAr ? 'بارك الله فيك! ترتيب صحيح 🌟' : 'MashaAllah! Correct order 🌟'}
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300">{puzzle.meaningEn}</div>
          <Button type="button" size="sm" onClick={nextAyah}>
            {isAr ? 'الآية التالية' : 'Next Verse'}
          </Button>
        </div>
      )}
    </div>
  );
}

// ── 4. Color-Coded Tajweed Spotter ──────────────────────────────────────────
function TajweedColorGame({
  isAr,
  remoteEvent,
  onEmit,
  onAwardStar,
}: {
  isAr: boolean;
  remoteEvent?: { id: number; data: Record<string, unknown> } | null;
  onEmit?: (data: Record<string, unknown>) => void;
  onAwardStar?: (n: number) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<TajweedSpotItem['rule'] | null>(null);
  const item = TAJWEED_SPOT_ITEMS[idx % TAJWEED_SPOT_ITEMS.length]!;
  const rules = Object.keys(TAJWEED_RULE_LABELS) as TajweedSpotItem['rule'][];

  useEffect(() => {
    if (!remoteEvent) return;
    const d = remoteEvent.data;
    if (d.kind === 'tajweed_color') {
      if (typeof d.idx === 'number') setIdx(d.idx);
      setPicked(typeof d.picked === 'string' ? (d.picked as TajweedSpotItem['rule']) : null);
    }
  }, [remoteEvent?.id]);

  const chooseRule = (rule: TajweedSpotItem['rule']) => {
    if (picked !== null) return;
    setPicked(rule);
    if (rule === item.rule) {
      playChime('win');
      onAwardStar?.(1);
    } else {
      playChime('wrong');
    }
    onEmit?.({ kind: 'tajweed_color', idx, picked: rule });
  };

  const next = () => {
    const nextIdx = (idx + 1) % TAJWEED_SPOT_ITEMS.length;
    setIdx(nextIdx);
    setPicked(null);
    onEmit?.({ kind: 'tajweed_color', idx: nextIdx, picked: null });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Badge variant="emerald">
          {isAr ? `اكتشف حكم التجويد (${idx + 1}/${TAJWEED_SPOT_ITEMS.length})` : `Spot the Tajweed Rule (${idx + 1}/${TAJWEED_SPOT_ITEMS.length})`}
        </Badge>
        <Button type="button" size="sm" variant="secondary" onClick={next}>
          <RotateCcw className="w-3.5 h-3.5" />
          {isAr ? 'مثال آخر' : 'Next'}
        </Button>
      </div>

      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-[#C59B38]/60 text-center space-y-2" dir="rtl">
        <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-relaxed">
          {item.snippet}
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 text-xs font-extrabold">
          {isAr ? 'ركّز على:' : 'Focus on:'} <span className="text-base">{item.highlight}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {rules.map((r) => {
          const meta = TAJWEED_RULE_LABELS[r];
          const isRight = picked !== null && r === item.rule;
          const isWrong = picked === r && r !== item.rule;
          return (
            <button
              key={r}
              type="button"
              onClick={() => chooseRule(r)}
              className={`p-3 rounded-xl text-xs font-extrabold text-white transition cursor-pointer ${
                isRight
                  ? 'bg-emerald-600 ring-2 ring-emerald-300'
                  : isWrong
                  ? 'bg-rose-600 opacity-90'
                  : `${meta.color} hover:opacity-90`
              }`}
            >
              {isAr ? meta.ar : meta.en}
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/60 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-amber-900 dark:text-amber-200">{isAr ? item.tipAr : item.tipEn}</span>
          <Button type="button" size="sm" onClick={next}>
            {isAr ? 'المثال التالي' : 'Next'}
          </Button>
        </div>
      )}
    </div>
  );
}

// ── Existing Quiz / XO / Buzzer / WordChain / Synced Puzzle ─────────────────
function QuizGame({
  gameId,
  title,
  bank,
  isAr,
  isModerator = false,
  remoteEvent,
  onEmit,
  onAwardStar,
}: {
  gameId: GameId;
  title: string;
  bank: QuizQuestion[];
  isAr: boolean;
  isModerator?: boolean;
  remoteEvent?: { id: number; data: Record<string, unknown> } | null;
  onEmit?: (data: Record<string, unknown>) => void;
  onAwardStar?: (n: number) => void;
}) {
  const seenRef = useRef<Set<number>>(new Set());
  const [questions, setQuestions] = useState<QuizQuestion[]>(() => pickShuffledQuestions(bank, 8, seenRef.current));
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const autoTimerRef = useRef<number | null>(null);

  const q = questions[idx]!;

  useEffect(() => {
    if (!remoteEvent) return;
    const d = remoteEvent.data;
    if (d.kind === 'quiz' && d.gameId === gameId) {
      if (autoTimerRef.current) {
        window.clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
      if (Array.isArray(d.questions)) setQuestions(d.questions as QuizQuestion[]);
      if (typeof d.idx === 'number') setIdx(d.idx);
      setSelected(typeof d.selected === 'number' ? d.selected : null);
      if (typeof d.score === 'number') setScore(d.score);
      if (typeof d.finished === 'boolean') setFinished(d.finished);
    }
  }, [remoteEvent?.id, gameId]);

  useEffect(() => {
    if (isModerator) {
      onEmit?.({ kind: 'quiz', gameId, questions, idx: 0, selected: null, score: 0, finished: false });
    }
    return () => {
      if (autoTimerRef.current) window.clearTimeout(autoTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, isModerator]);

  const advanceNext = (currentIdx: number, currentScore: number) => {
    if (autoTimerRef.current) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (currentIdx + 1 >= questions.length) {
      setFinished(true);
      onEmit?.({ kind: 'quiz', gameId, questions, idx: currentIdx, selected: null, score: currentScore, finished: true });
    } else {
      const nextIdx = currentIdx + 1;
      setIdx(nextIdx);
      setSelected(null);
      onEmit?.({ kind: 'quiz', gameId, questions, idx: nextIdx, selected: null, score: currentScore, finished: false });
    }
  };

  const handleAnswer = (optIdx: number) => {
    if (selected !== null) return;
    setSelected(optIdx);
    const right = optIdx === q.answer;
    const nextScore = right ? score + 1 : score;
    if (right) {
      setScore(nextScore);
      playChime('win');
      onAwardStar?.(1);
    } else {
      playChime('wrong');
    }
    onEmit?.({ kind: 'quiz', gameId, questions, idx, selected: optIdx, score: nextScore, finished: false });
    autoTimerRef.current = window.setTimeout(() => advanceNext(idx, nextScore), 1600);
  };

  const reset = () => {
    if (autoTimerRef.current) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    const fresh = pickShuffledQuestions(bank, 8, seenRef.current);
    setQuestions(fresh);
    setIdx(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
    onEmit?.({ kind: 'quiz', gameId, questions: fresh, idx: 0, selected: null, score: 0, finished: false });
  };

  if (finished) {
    return (
      <div className="text-center py-6 space-y-3">
        <Trophy className="w-12 h-12 mx-auto text-amber-500" />
        <h3 className="text-xl font-extrabold text-[#065F46] dark:text-emerald-400">
          {isAr ? `أحسنت! انتهت ${title}` : `Well done! Finished ${title}`}
        </h3>
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
          {isAr ? `النتيجة: ${score} من ${questions.length}` : `Score: ${score} / ${questions.length}`}
        </p>
        <Button type="button" onClick={reset}>
          <RotateCcw className="w-4 h-4" />
          {isAr ? `جولة جديدة (${bank.length} سؤالاً)` : `New Round (${bank.length} questions)`}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <Badge variant="emerald">
          {isAr ? `السؤال ${idx + 1} / ${questions.length} (من ${bank.length})` : `Q ${idx + 1} / ${questions.length} (${bank.length})`}
        </Badge>
        <div className="flex items-center gap-2">
          <Badge variant="gold">{isAr ? `النقاط: ${score}` : `Score: ${score}`}</Badge>
          <Button type="button" size="sm" variant="secondary" onClick={reset}>
            <RotateCcw className="w-3.5 h-3.5" />
            {isAr ? 'تبديل' : 'Shuffle'}
          </Button>
        </div>
      </div>
      <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-base font-extrabold text-slate-900 dark:text-white" dir="rtl">
        {q.q}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" dir="rtl">
        {q.options.map((opt, optIdx) => {
          const isCorrect = selected !== null && optIdx === q.answer;
          const isWrong = selected === optIdx && optIdx !== q.answer;
          return (
            <button
              key={optIdx}
              type="button"
              onClick={() => handleAnswer(optIdx)}
              className={`p-3 rounded-xl border text-right text-sm font-bold transition cursor-pointer flex items-center justify-between gap-2 ${
                isCorrect
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : isWrong
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border-slate-200 dark:border-slate-700 hover:border-[#065F46] dark:hover:border-emerald-400'
              }`}
            >
              <span>{opt}</span>
              {isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              {isWrong && <XCircle className="w-4 h-4 shrink-0" />}
            </button>
          );
        })}
      </div>
      {selected !== null && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/60 text-xs space-y-2" dir="rtl">
          <div className="font-bold text-amber-900 dark:text-amber-200">{q.explanation}</div>
          <Button type="button" size="sm" onClick={() => advanceNext(idx, score)}>
            {idx + 1 >= questions.length ? (isAr ? 'عرض النتيجة' : 'View Results') : isAr ? 'السؤال التالي' : 'Next Question'}
          </Button>
        </div>
      )}
    </div>
  );
}

function XOGame({
  isAr,
  isModerator = true,
  participants = [],
  localName = 'أنت',
  remoteEvent,
  onEmit,
}: {
  isAr: boolean;
  isModerator?: boolean;
  participants?: GameParticipant[];
  localName?: string;
  remoteEvent?: { id: number; data: Record<string, unknown> } | null;
  onEmit?: (data: Record<string, unknown>) => void;
}) {
  const uniqueNames = useMemo(() => Array.from(new Set([localName, ...participants.map((p) => p.name)].filter(Boolean))), [participants, localName]);
  const [board, setBoard] = useState<Array<'X' | 'O' | null>>(Array(9).fill(null));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [playerX, setPlayerX] = useState<string>(localName);
  const [playerO, setPlayerO] = useState<string>(() => participants.find((p) => !p.isLocal && p.name !== localName)?.name ?? '__AI__');
  const [scores, setScores] = useState({ X: 0, O: 0 });
  const vsAI = playerO === '__AI__';

  useEffect(() => {
    if (!remoteEvent) return;
    const d = remoteEvent.data;
    if (d.kind === 'xo') {
      if (Array.isArray(d.board)) setBoard(d.board as Array<'X' | 'O' | null>);
      if (d.turn === 'X' || d.turn === 'O') setTurn(d.turn);
      if (typeof d.playerX === 'string') setPlayerX(d.playerX);
      if (typeof d.playerO === 'string') setPlayerO(d.playerO);
      if (d.scores && typeof d.scores === 'object') setScores(d.scores as { X: number; O: number });
    }
  }, [remoteEvent?.id]);

  const winner = useMemo(() => checkXOWinner(board), [board]);
  const activePlayerName = turn === 'X' ? playerX : playerO;
  const isMyTurn = vsAI ? turn === 'X' && (localName === playerX || isModerator) : localName === activePlayerName || (isModerator && playerX === playerO);

  const handleCell = (i: number) => {
    if (board[i] || winner || !isMyTurn) return;
    playChime('tap');
    const next = [...board];
    next[i] = turn;
    let nextScores = { ...scores };
    let nextTurn: 'X' | 'O' = turn;

    const afterPlayer = checkXOWinner(next);
    if (afterPlayer) {
      if (afterPlayer === 'X' || afterPlayer === 'O') {
        nextScores = { ...nextScores, [afterPlayer]: nextScores[afterPlayer] + 1 };
        playChime('win');
      }
      setBoard(next);
      setScores(nextScores);
      onEmit?.({ kind: 'xo', board: next, turn: nextTurn, playerX, playerO, scores: nextScores });
      return;
    }

    if (vsAI) {
      const empty = next.map((v, idx) => (v === null ? idx : -1)).filter((idx) => idx >= 0);
      if (empty.length > 0) {
        next[empty[Math.floor(Math.random() * empty.length)]!] = 'O';
        if (checkXOWinner(next) === 'O') nextScores = { ...nextScores, O: nextScores.O + 1 };
      }
      nextTurn = 'X';
      setBoard(next);
      setTurn('X');
      setScores(nextScores);
    } else {
      nextTurn = turn === 'X' ? 'O' : 'X';
      setBoard(next);
      setTurn(nextTurn);
    }
    onEmit?.({ kind: 'xo', board: next, turn: nextTurn, playerX, playerO, scores: nextScores });
  };

  const applyPlayers = (nextX: string, nextO: string) => {
    const empty = Array(9).fill(null);
    setPlayerX(nextX);
    setPlayerO(nextO);
    setBoard(empty);
    setTurn('X');
    const resetScores = { X: 0, O: 0 };
    setScores(resetScores);
    onEmit?.({ kind: 'xo', board: empty, turn: 'X', playerX: nextX, playerO: nextO, scores: resetScores });
  };

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
        <div className="font-extrabold text-slate-700 dark:text-amber-300 flex items-center gap-1.5">
          <Users className="w-4 h-4" />
          {isAr ? 'اختر اللاعبين من الحلقة:' : 'Choose Players:'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            value={playerX}
            disabled={!isModerator}
            onChange={(e) => applyPlayers(e.target.value, playerO)}
            className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
          >
            {uniqueNames.map((n) => (
              <option key={n} value={n}>X: {n}</option>
            ))}
          </select>
          <select
            value={playerO}
            disabled={!isModerator}
            onChange={(e) => applyPlayers(playerX, e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
          >
            <option value="__AI__">{isAr ? 'O: 🤖 الكمبيوتر (فردي)' : 'O: 🤖 Computer (Solo)'}</option>
            {uniqueNames.map((n) => (
              <option key={n} value={n}>O: {n}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center justify-center gap-3 text-xs font-bold">
        <Badge variant="emerald">X ({playerX}): {scores.X}</Badge>
        <Badge variant="gold">O ({vsAI ? (isAr ? 'الكمبيوتر' : 'AI') : playerO}): {scores.O}</Badge>
      </div>

      <div className="grid grid-cols-3 gap-2 max-w-[260px] mx-auto" dir="ltr">
        {board.map((cell, i) => (
          <button
            key={i}
            type="button"
            onClick={() => handleCell(i)}
            className="h-20 rounded-xl border-2 border-[#C59B38]/60 bg-white dark:bg-slate-800 text-3xl font-extrabold flex items-center justify-center cursor-pointer hover:bg-emerald-50 dark:hover:bg-slate-700 transition"
          >
            <span className={cell === 'X' ? 'text-[#065F46] dark:text-emerald-400' : 'text-amber-600'}>{cell}</span>
          </button>
        ))}
      </div>

      <div className="text-center space-y-2">
        <div className="text-sm font-extrabold text-slate-900 dark:text-white">
          {winner === 'draw'
            ? isAr ? 'تعادل!' : 'Draw!'
            : winner
            ? isAr
              ? `الفائز: ${winner === 'X' ? `${playerX} (X)` : vsAI ? 'الكمبيوتر (O)' : `${playerO} (O)`}`
              : `Winner: ${winner === 'X' ? playerX : vsAI ? 'AI' : playerO}`
            : isMyTurn
            ? isAr ? `دورك الآن (${turn})` : `Your turn (${turn})`
            : isAr ? `بانتظار: ${activePlayerName} (${turn})` : `Waiting for ${activePlayerName} (${turn})`}
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => {
            const emptyBoard = Array(9).fill(null);
            setBoard(emptyBoard);
            setTurn('X');
            onEmit?.({ kind: 'xo', board: emptyBoard, turn: 'X', playerX, playerO, scores });
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {isAr ? 'جولة جديدة' : 'New Round'}
        </Button>
      </div>
    </div>
  );
}

function GroupBuzzerGame({
  isAr,
  isModerator = true,
  localName = 'أنت',
  remoteEvent,
  onEmit,
}: {
  isAr: boolean;
  isModerator?: boolean;
  localName?: string;
  remoteEvent?: { id: number; data: Record<string, unknown> } | null;
  onEmit?: (data: Record<string, unknown>) => void;
}) {
  const allBank = useMemo(
    () => [...AQEEDAH_QUESTIONS, ...TAJWEED_QUESTIONS, ...SURAHS_QUESTIONS, ...PROPHETS_QUESTIONS, ...ARABIC_QUESTIONS, ...IQ_QUESTIONS],
    []
  );
  const seenRef = useRef<Set<number>>(new Set());
  const [question, setQuestion] = useState<QuizQuestion>(() => pickShuffledQuestions(allBank, 1, seenRef.current)[0]!);
  const [buzzedBy, setBuzzedBy] = useState<string | null>(null);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!remoteEvent) return;
    const d = remoteEvent.data;
    if (d.kind === 'buzzer') {
      if (d.question && typeof d.question === 'object') setQuestion(d.question as QuizQuestion);
      setBuzzedBy(typeof d.buzzedBy === 'string' ? d.buzzedBy : null);
      setSelectedOpt(typeof d.selectedOpt === 'number' ? d.selectedOpt : null);
      if (d.scores && typeof d.scores === 'object') setScores(d.scores as Record<string, number>);
    }
  }, [remoteEvent?.id]);

  useEffect(() => {
    if (isModerator) {
      onEmit?.({ kind: 'buzzer', question, buzzedBy: null, selectedOpt: null, scores });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModerator]);

  const handleBuzz = () => {
    if (buzzedBy) return;
    playChime('tap');
    setBuzzedBy(localName);
    onEmit?.({ kind: 'buzzer', question, buzzedBy: localName, selectedOpt: null, scores });
  };

  const handlePickOption = (optIdx: number) => {
    if ((buzzedBy !== localName && !isModerator) || selectedOpt !== null) return;
    setSelectedOpt(optIdx);
    const responder = buzzedBy || localName;
    const isRight = optIdx === question.answer;
    if (isRight) playChime('win');
    else playChime('wrong');
    const nextScores = { ...scores, [responder]: (scores[responder] ?? 0) + (isRight ? 2 : 0) };
    setScores(nextScores);
    onEmit?.({ kind: 'buzzer', question, buzzedBy: responder, selectedOpt: optIdx, scores: nextScores });
  };

  const nextQuestion = () => {
    const fresh = pickShuffledQuestions(allBank, 1, seenRef.current)[0]!;
    setQuestion(fresh);
    setBuzzedBy(null);
    setSelectedOpt(null);
    onEmit?.({ kind: 'buzzer', question: fresh, buzzedBy: null, selectedOpt: null, scores });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <Badge variant="emerald">{isAr ? 'تحدي السرعة الجماعي' : 'Group Speed Buzzer'}</Badge>
        <Button type="button" size="sm" variant="secondary" onClick={nextQuestion}>
          <RotateCcw className="w-3.5 h-3.5" />
          {isAr ? 'السؤال التالي' : 'Next'}
        </Button>
      </div>
      <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-base font-extrabold text-slate-900 dark:text-white" dir="rtl">
        {question.q}
      </div>
      {!buzzedBy ? (
        <div className="text-center py-2">
          <Button type="button" onClick={handleBuzz} className="px-6 py-3 text-sm font-extrabold">
            <Bell className="w-5 h-5" />
            {isAr ? 'أعرف الإجابة! اضغط الجرس 🔔' : 'Buzz First! 🔔'}
          </Button>
        </div>
      ) : (
        <div className="p-2.5 rounded-xl bg-amber-500/20 border border-amber-500/50 text-center text-xs font-extrabold text-amber-800 dark:text-amber-200">
          🔔 {buzzedBy}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" dir="rtl">
        {question.options.map((opt, i) => {
          const isCorrect = selectedOpt !== null && i === question.answer;
          const isWrong = selectedOpt === i && i !== question.answer;
          return (
            <button
              key={i}
              type="button"
              disabled={!buzzedBy || (buzzedBy !== localName && !isModerator)}
              onClick={() => handlePickOption(i)}
              className={`p-3 rounded-xl border text-right text-sm font-bold transition cursor-pointer disabled:opacity-70 ${
                isCorrect
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : isWrong
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border-slate-200 dark:border-slate-700'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
      {selectedOpt !== null && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/60 text-xs font-bold text-amber-900 dark:text-amber-200" dir="rtl">
          {question.explanation}
        </div>
      )}
      {Object.keys(scores).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(scores)
            .sort((a, b) => b[1] - a[1])
            .map(([name, pts]) => (
              <Badge key={name} variant="gold">{name}: {pts}</Badge>
            ))}
        </div>
      )}
    </div>
  );
}

function GroupWordChainGame({
  isAr,
  isModerator = true,
  participants = [],
  localName = 'أنت',
  remoteEvent,
  onEmit,
}: {
  isAr: boolean;
  isModerator?: boolean;
  participants?: GameParticipant[];
  localName?: string;
  remoteEvent?: { id: number; data: Record<string, unknown> } | null;
  onEmit?: (data: Record<string, unknown>) => void;
}) {
  const playerNames = useMemo(() => Array.from(new Set([localName, ...participants.map((p) => p.name)].filter(Boolean))), [participants, localName]);
  const [topicIdx, setTopicIdx] = useState(0);
  const [turnIdx, setTurnIdx] = useState(0);
  const [entries, setEntries] = useState<Array<{ player: string; word: string }>>([]);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [wordInput, setWordInput] = useState('');

  useEffect(() => {
    if (!remoteEvent) return;
    const d = remoteEvent.data;
    if (d.kind === 'wordchain') {
      if (typeof d.topicIdx === 'number') setTopicIdx(d.topicIdx);
      if (typeof d.turnIdx === 'number') setTurnIdx(d.turnIdx);
      if (Array.isArray(d.entries)) setEntries(d.entries as Array<{ player: string; word: string }>);
      if (d.scores && typeof d.scores === 'object') setScores(d.scores as Record<string, number>);
    }
  }, [remoteEvent?.id]);

  const safeTurnIdx = playerNames.length ? turnIdx % playerNames.length : 0;
  const activePlayer = playerNames[safeTurnIdx] ?? localName;
  const isMyTurn = activePlayer === localName || isModerator;
  const topic = WORD_CHAIN_TOPICS[topicIdx % WORD_CHAIN_TOPICS.length]!;

  const submitWord = (e: React.FormEvent) => {
    e.preventDefault();
    const w = wordInput.trim();
    if (!w || !isMyTurn) return;
    const nextEntries = [...entries, { player: activePlayer, word: w }];
    const nextScores = { ...scores, [activePlayer]: (scores[activePlayer] ?? 0) + 1 };
    const nextTurn = (safeTurnIdx + 1) % Math.max(playerNames.length, 1);
    setEntries(nextEntries);
    setScores(nextScores);
    setTurnIdx(nextTurn);
    setWordInput('');
    onEmit?.({ kind: 'wordchain', topicIdx, turnIdx: nextTurn, entries: nextEntries, scores: nextScores });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <Badge variant="emerald">{isAr ? `${playerNames.length} لاعبين` : `${playerNames.length} Players`}</Badge>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => {
            const nextT = (topicIdx + 1) % WORD_CHAIN_TOPICS.length;
            setTopicIdx(nextT);
            setEntries([]);
            onEmit?.({ kind: 'wordchain', topicIdx: nextT, turnIdx: 0, entries: [], scores });
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {isAr ? 'تغيير التحدي' : 'Next Topic'}
        </Button>
      </div>
      <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-1" dir="rtl">
        <div className="text-base font-extrabold text-slate-900 dark:text-white">{topic}</div>
        <div className="text-xs font-bold text-amber-600 dark:text-amber-300">
          {isAr ? `الدور على: ${activePlayer}` : `Turn: ${activePlayer}`}
        </div>
      </div>
      <form onSubmit={submitWord} className="flex gap-2">
        <input
          value={wordInput}
          onChange={(e) => setWordInput(e.target.value)}
          disabled={!isMyTurn}
          placeholder={isMyTurn ? (isAr ? 'اكتب إجابتك...' : 'Your word...') : activePlayer}
          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
        />
        <Button type="submit" disabled={!isMyTurn}>
          <MessageSquarePlus className="w-4 h-4" />
          {isAr ? 'إرسال' : 'Send'}
        </Button>
      </form>
      {entries.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {entries.map((item, i) => (
            <span key={i} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold">
              <span className="text-emerald-600 dark:text-emerald-400">{item.player}:</span> {item.word}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function MemoryPuzzleGame({
  isAr,
  remoteEvent,
  onEmit,
  onAwardStar,
}: {
  isAr: boolean;
  remoteEvent?: { id: number; data: Record<string, unknown> } | null;
  onEmit?: (data: Record<string, unknown>) => void;
  onAwardStar?: (n: number) => void;
}) {
  const [cards, setCards] = useState<PuzzleCard[]>(() => buildShuffledCards());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);

  useEffect(() => {
    if (!remoteEvent) return;
    const d = remoteEvent.data;
    if (d.kind === 'puzzle') {
      if (Array.isArray(d.cards)) setCards(d.cards as PuzzleCard[]);
      if (Array.isArray(d.flipped)) setFlipped(d.flipped as number[]);
      if (Array.isArray(d.matchedPairs)) setMatchedPairs(d.matchedPairs as number[]);
      if (typeof d.moves === 'number') setMoves(d.moves);
    }
  }, [remoteEvent?.id]);

  const handleFlip = (idx: number) => {
    if (flipped.length === 2 || flipped.includes(idx)) return;
    const card = cards[idx]!;
    if (matchedPairs.includes(card.pairId)) return;

    playChime('tap');
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const first = cards[nextFlipped[0]!]!;
      const second = cards[nextFlipped[1]!]!;
      if (first.pairId === second.pairId) {
        playChime('win');
        onAwardStar?.(1);
        const nextMatched = [...matchedPairs, first.pairId];
        setMatchedPairs(nextMatched);
        setFlipped([]);
        onEmit?.({ kind: 'puzzle', cards, flipped: [], matchedPairs: nextMatched, moves: nextMoves });
      } else {
        onEmit?.({ kind: 'puzzle', cards, flipped: nextFlipped, matchedPairs, moves: nextMoves });
        window.setTimeout(() => {
          setFlipped([]);
          onEmit?.({ kind: 'puzzle', cards, flipped: [], matchedPairs, moves: nextMoves });
        }, 800);
      }
    } else {
      onEmit?.({ kind: 'puzzle', cards, flipped: nextFlipped, matchedPairs, moves });
    }
  };

  const reset = () => {
    const fresh = buildShuffledCards();
    setCards(fresh);
    setFlipped([]);
    setMatchedPairs([]);
    setMoves(0);
    onEmit?.({ kind: 'puzzle', cards: fresh, flipped: [], matchedPairs: [], moves: 0 });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
        <span>
          {isAr
            ? `طابق الكلمة بمعناها (${ALL_PUZZLE_PAIRS.length} زوجاً متجدداً)`
            : `Match words & meanings (${ALL_PUZZLE_PAIRS.length} pairs)`}
        </span>
        <div className="flex items-center gap-2">
          <Badge variant="gold">{isAr ? `المحاولات: ${moves}` : `Moves: ${moves}`}</Badge>
          <Button type="button" size="sm" variant="secondary" onClick={reset}>
            <RotateCcw className="w-3.5 h-3.5" />
            {isAr ? 'جديد' : 'New'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {cards.map((c, idx) => {
          const isOpen = flipped.includes(idx) || matchedPairs.includes(c.pairId);
          const isMatched = matchedPairs.includes(c.pairId);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => handleFlip(idx)}
              className={`h-20 rounded-xl border-2 p-2 text-xs font-extrabold flex items-center justify-center text-center cursor-pointer transition ${
                isMatched
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : isOpen
                  ? 'bg-amber-50 dark:bg-amber-950/50 border-[#C59B38] text-slate-900 dark:text-white'
                  : 'bg-[#065F46] text-amber-200 border-[#C59B38]/70 hover:opacity-90'
              }`}
            >
              {isOpen ? c.text : '؟'}
            </button>
          );
        })}
      </div>

      {matchedPairs.length === 6 && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-center text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
          {isAr ? `ممتاز! أكملت البازل في ${moves} محاولة 🌟` : `Awesome! Completed in ${moves} moves 🌟`}
        </div>
      )}
    </div>
  );
}

export function SessionGamesPanel({
  isModerator = true,
  participants = [],
  localName = 'أنت',
  remoteEvent,
  onSyncEmit,
}: {
  isModerator?: boolean;
  participants?: GameParticipant[];
  localName?: string;
  remoteEvent?: { id: number; data: Record<string, unknown> } | null;
  onSyncEmit?: (data: Record<string, unknown>) => void;
}) {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const [activeGame, setActiveGame] = useState<GameId>('kids_quiz');
  const [totalStars, setTotalStars] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem('alwah_kids_stars') || 0) || 0;
    } catch {
      return 0;
    }
  });

  const awardStar = (n: number) => {
    setTotalStars((prev) => {
      const next = prev + n;
      try {
        window.localStorage.setItem('alwah_kids_stars', String(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const gamesMenu = useMemo(
    (): Array<{ id: GameId; label: string; icon: React.ComponentType<{ className?: string }>; kids?: boolean }> => [
      { id: 'kids_quiz', label: isAr ? `مسابقة الأطفال (${KIDS_FUN_QUESTIONS.length})` : `Kids Quiz (${KIDS_FUN_QUESTIONS.length})`, icon: Star, kids: true },
      { id: 'arabic_letters', label: isAr ? 'حروف الهجاء (28)' : 'Arabic Letters', icon: Type, kids: true },
      { id: 'ayah_order', label: isAr ? `رتّب الآية (${AYAH_ORDER_PUZZLES.length})` : 'Build Ayah', icon: ListOrdered, kids: true },
      { id: 'tajweed_color', label: isAr ? 'ألوان التجويد' : 'Tajweed Colors', icon: Palette, kids: true },
      { id: 'puzzle', label: isAr ? `بازل المعاني (${ALL_PUZZLE_PAIRS.length})` : 'Word Match', icon: Puzzle, kids: true },
      { id: 'xo', label: isAr ? 'إكس أو (X/O)' : 'Tic-Tac-Toe', icon: Grid3X3 },
      { id: 'buzzer', label: isAr ? 'الجرس الجماعي' : 'Group Buzzer', icon: Bell },
      { id: 'wordchain', label: isAr ? 'سباق الكلمات' : 'Word Chain', icon: Users },
      { id: 'aqeedah', label: isAr ? `العقيدة (${AQEEDAH_QUESTIONS.length})` : `Aqeedah (${AQEEDAH_QUESTIONS.length})`, icon: ShieldCheck },
      { id: 'tajweed', label: isAr ? `التجويد (${TAJWEED_QUESTIONS.length})` : `Tajweed (${TAJWEED_QUESTIONS.length})`, icon: Sparkles },
      { id: 'prophets', label: isAr ? `الأنبياء (${PROPHETS_QUESTIONS.length})` : `Prophets (${PROPHETS_QUESTIONS.length})`, icon: Brain },
      { id: 'surahs', label: isAr ? `السور (${SURAHS_QUESTIONS.length})` : `Surahs (${SURAHS_QUESTIONS.length})`, icon: BookOpen },
      { id: 'arabic', label: isAr ? `العربية (${ARABIC_QUESTIONS.length})` : `Arabic (${ARABIC_QUESTIONS.length})`, icon: Languages },
      { id: 'iq', label: isAr ? `ألغاز وذكاء (${IQ_QUESTIONS.length})` : `IQ Puzzles (${IQ_QUESTIONS.length})`, icon: Lightbulb },
    ],
    [isAr]
  );

  useEffect(() => {
    if (!remoteEvent) return;
    const d = remoteEvent.data;
    if (d.kind === 'tab' && typeof d.game === 'string') setActiveGame(d.game as GameId);
    else if (d.kind === 'xo') setActiveGame('xo');
    else if (d.kind === 'buzzer') setActiveGame('buzzer');
    else if (d.kind === 'wordchain') setActiveGame('wordchain');
    else if (d.kind === 'puzzle') setActiveGame('puzzle');
    else if (d.kind === 'arabic_letters') setActiveGame('arabic_letters');
    else if (d.kind === 'ayah_order') setActiveGame('ayah_order');
    else if (d.kind === 'tajweed_color') setActiveGame('tajweed_color');
    else if (d.kind === 'quiz' && typeof d.gameId === 'string') setActiveGame(d.gameId as GameId);
  }, [remoteEvent?.id]);

  return (
    <Card className="p-4 sm:p-5 space-y-4 border-2 border-[#C59B38]/60 bg-gradient-to-b from-amber-50/40 to-white dark:from-slate-900 dark:to-slate-950">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-extrabold text-base sm:text-lg text-[#065F46] dark:text-emerald-400 flex items-center gap-2">
          <Gamepad2 className="w-5 h-5 text-[#C59B38]" />
          {isAr ? 'ألعاب تعليمية للأطفال والأعاجم والكبار' : 'Interactive Kids, Non-Native & Group Games'}
        </h2>
        <div className="flex items-center gap-2">
          <Badge variant="gold">
            <Star className="w-3.5 h-3.5 inline me-1" />
            {isAr ? `نجومك: ${totalStars}` : `Stars: ${totalStars}`}
          </Badge>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
            {isAr ? 'تتزامن مباشرة داخل الحلقة' : 'Synced live in room'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {gamesMenu.map((g) => {
          const Icon = g.icon;
          const active = activeGame === g.id;
          return (
            <Button
              key={g.id}
              type="button"
              size="sm"
              variant={active ? 'primary' : 'secondary'}
              onClick={() => {
                setActiveGame(g.id);
                onSyncEmit?.({ kind: 'tab', game: g.id });
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              {g.label}
            </Button>
          );
        })}
      </div>

      <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
        {activeGame === 'kids_quiz' && (
          <KidsBilingualQuizGame isAr={isAr} isModerator={isModerator} remoteEvent={remoteEvent} onEmit={onSyncEmit} onAwardStar={awardStar} />
        )}
        {activeGame === 'arabic_letters' && (
          <ArabicLettersGame isAr={isAr} remoteEvent={remoteEvent} onEmit={onSyncEmit} onAwardStar={awardStar} />
        )}
        {activeGame === 'ayah_order' && (
          <AyahOrderGame isAr={isAr} remoteEvent={remoteEvent} onEmit={onSyncEmit} onAwardStar={awardStar} />
        )}
        {activeGame === 'tajweed_color' && (
          <TajweedColorGame isAr={isAr} remoteEvent={remoteEvent} onEmit={onSyncEmit} onAwardStar={awardStar} />
        )}
        {activeGame === 'puzzle' && (
          <MemoryPuzzleGame isAr={isAr} remoteEvent={remoteEvent} onEmit={onSyncEmit} onAwardStar={awardStar} />
        )}
        {activeGame === 'xo' && (
          <XOGame isAr={isAr} isModerator={isModerator} participants={participants} localName={localName} remoteEvent={remoteEvent} onEmit={onSyncEmit} />
        )}
        {activeGame === 'buzzer' && (
          <GroupBuzzerGame isAr={isAr} isModerator={isModerator} localName={localName} remoteEvent={remoteEvent} onEmit={onSyncEmit} />
        )}
        {activeGame === 'wordchain' && (
          <GroupWordChainGame isAr={isAr} isModerator={isModerator} participants={participants} localName={localName} remoteEvent={remoteEvent} onEmit={onSyncEmit} />
        )}
        {activeGame === 'aqeedah' && (
          <QuizGame key="aqeedah" isAr={isAr} gameId="aqeedah" title="مسابقة العقيدة" bank={AQEEDAH_QUESTIONS} isModerator={isModerator} remoteEvent={remoteEvent} onEmit={onSyncEmit} onAwardStar={awardStar} />
        )}
        {activeGame === 'tajweed' && (
          <QuizGame key="tajweed" isAr={isAr} gameId="tajweed" title="مسابقة التجويد" bank={TAJWEED_QUESTIONS} isModerator={isModerator} remoteEvent={remoteEvent} onEmit={onSyncEmit} onAwardStar={awardStar} />
        )}
        {activeGame === 'prophets' && (
          <QuizGame key="prophets" isAr={isAr} gameId="prophets" title="مسابقة الأنبياء" bank={PROPHETS_QUESTIONS} isModerator={isModerator} remoteEvent={remoteEvent} onEmit={onSyncEmit} onAwardStar={awardStar} />
        )}
        {activeGame === 'surahs' && (
          <QuizGame key="surahs" isAr={isAr} gameId="surahs" title="مسابقة السور" bank={SURAHS_QUESTIONS} isModerator={isModerator} remoteEvent={remoteEvent} onEmit={onSyncEmit} onAwardStar={awardStar} />
        )}
        {activeGame === 'arabic' && (
          <QuizGame key="arabic" isAr={isAr} gameId="arabic" title="مسابقة العربية" bank={ARABIC_QUESTIONS} isModerator={isModerator} remoteEvent={remoteEvent} onEmit={onSyncEmit} onAwardStar={awardStar} />
        )}
        {activeGame === 'iq' && (
          <QuizGame key="iq" isAr={isAr} gameId="iq" title="ألغاز وذكاء" bank={IQ_QUESTIONS} isModerator={isModerator} remoteEvent={remoteEvent} onEmit={onSyncEmit} onAwardStar={awardStar} />
        )}
      </div>
    </Card>
  );
}
