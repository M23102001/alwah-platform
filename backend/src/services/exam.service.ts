import { getSurahByNumber, type AyahItem } from './quran.service';
import { AppError } from '../utils/response';

export type ExamDifficulty = 'easy' | 'medium' | 'hard';
export type QuestionResult = 'correct' | 'hesitation' | 'wrong';

export interface GeneratedExamQuestion {
  ayah_number: number;
  prompt_text: string;
  full_ayah: string;
}

export interface GradedExamQuestion extends GeneratedExamQuestion {
  result: QuestionResult;
}

function firstNWords(text: string, wordCount: number): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= wordCount) return text.trim();
  return `${words.slice(0, wordCount).join(' ')} ...`;
}

function pickRandomDistinct<T>(items: T[], count: number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

export async function generateSurahExamQuestions(
  db: D1Database,
  surahNumber: number,
  difficulty: ExamDifficulty
): Promise<{
  surah_number: number;
  surah_name: string;
  difficulty: ExamDifficulty;
  questions: GeneratedExamQuestion[];
}> {
  const surah = await getSurahByNumber(db, surahNumber);
  if (surah.ayahs.length === 0) {
    throw new AppError('بيانات آيات السورة غير متوفرة', 404, 'SURAH_EMPTY');
  }

  let selectedAyahs: AyahItem[] = [];
  let wordLimit = 4;

  if (difficulty === 'easy') {
    wordLimit = 4;
    const halfEnd = Math.max(1, Math.ceil(surah.ayahs.length / 2));
    const firstHalf = surah.ayahs.slice(0, halfEnd);
    const shorterPool = [...firstHalf].sort((a, b) => a.text.length - b.text.length);
    const candidatePool = shorterPool.slice(0, Math.max(4, Math.ceil(shorterPool.length * 0.75)));
    selectedAyahs = pickRandomDistinct(candidatePool, 4);
  } else if (difficulty === 'medium') {
    wordLimit = 3;
    const targetCount = Math.min(5, surah.ayahs.length);
    const bucketSize = surah.ayahs.length / targetCount;
    const picked: AyahItem[] = [];
    for (let i = 0; i < targetCount; i++) {
      const start = Math.floor(i * bucketSize);
      const end = Math.max(start + 1, Math.floor((i + 1) * bucketSize));
      const slice = surah.ayahs.slice(start, end);
      if (slice.length > 0) {
        const randIdx = Math.floor(Math.random() * slice.length);
        picked.push(slice[randIdx]!);
      }
    }
    selectedAyahs = picked;
  } else {
    wordLimit = 2;
    const longerPool = [...surah.ayahs]
      .sort((a, b) => b.text.length - a.text.length)
      .slice(0, Math.max(7, Math.ceil(surah.ayahs.length * 0.6)));
    selectedAyahs = pickRandomDistinct(longerPool, 7);
  }

  selectedAyahs.sort((a, b) => a.numberInSurah - b.numberInSurah);

  const questions: GeneratedExamQuestion[] = selectedAyahs.map((ayah) => ({
    ayah_number: ayah.numberInSurah,
    prompt_text: firstNWords(ayah.text, wordLimit),
    full_ayah: ayah.text,
  }));

  return {
    surah_number: surah.number,
    surah_name: surah.name_ar,
    difficulty,
    questions,
  };
}

export async function saveSurahExamResult(
  db: D1Database,
  params: {
    student_id: number;
    teacher_id: number;
    surah_number: number;
    difficulty: ExamDifficulty;
    questions: GradedExamQuestion[];
  }
) {
  const student = await db
    .prepare('SELECT id FROM students WHERE id = ?')
    .bind(params.student_id)
    .first<{ id: number }>();
  if (!student) {
    throw new AppError('الطالب غير موجود', 404, 'STUDENT_NOT_FOUND');
  }

  const total = params.questions.length;
  let points = 0;
  for (const q of params.questions) {
    if (q.result === 'correct') points += 1;
    else if (q.result === 'hesitation') points += 0.5;
  }

  const score = Math.round((points / total) * 1000) / 10;
  const passed = score >= 70 ? 1 : 0;

  const insertRes = await db
    .prepare(
      `INSERT INTO surah_exams (student_id, teacher_id, surah_number, difficulty, questions_json, score, passed)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      params.student_id,
      params.teacher_id,
      params.surah_number,
      params.difficulty,
      JSON.stringify(params.questions),
      score,
      passed
    )
    .run();

  return {
    id: insertRes.meta.last_row_id,
    student_id: params.student_id,
    surah_number: params.surah_number,
    difficulty: params.difficulty,
    score,
    passed: passed === 1,
  };
}

export interface PlacementQuestion {
  id: number;
  type: 'next_ayah' | 'which_surah' | 'missing_word';
  surah_number: number;
  surah_name: string;
  prompt: string;
  ayah_text: string;
  options: string[];
  correct_index: number;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function truncateWords(text: string, maxWords = 14): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) return text.trim();
  return `${words.slice(0, maxWords).join(' ')} ...`;
}

export async function generatePlacementExam(
  db: D1Database,
  fromSurahNumber: number
): Promise<{
  from_surah: number;
  from_surah_name: string;
  to_surah: number;
  to_surah_name: string;
  questions: PlacementQuestion[];
}> {
  const clampedFrom = Math.max(1, Math.min(114, fromSurahNumber));
  const rows = await db
    .prepare(
      `SELECT number, name_ar, ayah_count, ayahs_json
       FROM quran_surahs
       WHERE number >= ? AND number <= 114
       ORDER BY number ASC`
    )
    .bind(clampedFrom)
    .all<{ number: number; name_ar: string; ayah_count: number; ayahs_json: string }>();

  const parsedSurahs = rows.results
    .map((r) => {
      let ayahs: AyahItem[] = [];
      try {
        ayahs = JSON.parse(r.ayahs_json) as AyahItem[];
      } catch {
        ayahs = [];
      }
      return { number: r.number, name_ar: r.name_ar, ayahs };
    })
    .filter((s) => s.ayahs.length > 0);

  if (parsedSurahs.length === 0) {
    throw new AppError('بيانات السور غير متوفرة حالياً', 404, 'SURAH_EMPTY');
  }

  const fromMeta = parsedSurahs[0]!;
  const toMeta = parsedSurahs[parsedSurahs.length - 1]!;

  // Collect pool of ayahs across the range [clampedFrom .. 114]
  const allAyahsInRange: Array<{ surahNumber: number; surahName: string; ayah: AyahItem }> = [];
  for (const s of parsedSurahs) {
    for (const a of s.ayahs) {
      allAyahsInRange.push({ surahNumber: s.number, surahName: s.name_ar, ayah: a });
    }
  }

  // Pick up to 10 evenly distributed surahs from [clampedFrom .. 114]
  const targetCount = Math.min(10, Math.max(3, parsedSurahs.length));
  const chosenSurahs: typeof parsedSurahs = [];
  if (parsedSurahs.length <= targetCount) {
    chosenSurahs.push(...parsedSurahs);
  } else {
    for (let i = 0; i < targetCount; i++) {
      const idx = Math.min(
        parsedSurahs.length - 1,
        Math.floor((i * (parsedSurahs.length - 1)) / (targetCount - 1))
      );
      chosenSurahs.push(parsedSurahs[idx]!);
    }
  }

  const questions: PlacementQuestion[] = [];
  const questionTypes: Array<PlacementQuestion['type']> = ['next_ayah', 'which_surah', 'missing_word'];

  for (let i = 0; i < chosenSurahs.length; i++) {
    const s = chosenSurahs[i]!;
    const preferredType = questionTypes[i % questionTypes.length]!;

    // Try next_ayah if surah has >= 2 ayahs
    if (preferredType === 'next_ayah' && s.ayahs.length >= 2) {
      const idx = Math.floor(Math.random() * (s.ayahs.length - 1));
      const curr = s.ayahs[idx]!;
      const next = s.ayahs[idx + 1]!;
      const correctText = truncateWords(next.text, 12);

      const distractorPool = shuffleArray(
        allAyahsInRange.filter(
          (item) =>
            !(item.surahNumber === s.number && item.ayah.numberInSurah === next.numberInSurah) &&
            truncateWords(item.ayah.text, 12) !== correctText
        )
      )
        .slice(0, 3)
        .map((d) => truncateWords(d.ayah.text, 12));

      if (distractorPool.length === 3) {
        const rawOptions = [correctText, ...distractorPool];
        const shuffled = shuffleArray(rawOptions);
        questions.push({
          id: i + 1,
          type: 'next_ayah',
          surah_number: s.number,
          surah_name: s.name_ar,
          prompt: `ما هي الآية التالية لهذه الآية في سورة ${s.name_ar}؟`,
          ayah_text: `${curr.text} ﴿${curr.numberInSurah}﴾`,
          options: shuffled,
          correct_index: shuffled.indexOf(correctText),
        });
        continue;
      }
    }

    // Try missing_word if we have a suitable ayah with >= 5 words
    const longAyahs = s.ayahs.filter((a) => a.text.trim().split(/\s+/).length >= 5);
    if (preferredType === 'missing_word' && longAyahs.length > 0) {
      const targetAyah = longAyahs[Math.floor(Math.random() * longAyahs.length)]!;
      const words = targetAyah.text.trim().split(/\s+/);
      const candidateIndices = words
        .map((w, idx) => ({ w, idx }))
        .filter((item) => item.idx > 0 && item.idx < words.length - 1 && item.w.length >= 3);

      if (candidateIndices.length > 0) {
        const picked = candidateIndices[Math.floor(Math.random() * candidateIndices.length)]!;
        const correctWord = picked.w;
        const maskedWords = [...words];
        maskedWords[picked.idx] = '______';

        const wordPool = new Set<string>();
        for (const item of shuffleArray(allAyahsInRange)) {
          for (const w of item.ayah.text.trim().split(/\s+/)) {
            if (w.length >= 3 && w !== correctWord) {
              wordPool.add(w);
            }
            if (wordPool.size >= 3) break;
          }
          if (wordPool.size >= 3) break;
        }

        if (wordPool.size === 3) {
          const shuffled = shuffleArray([correctWord, ...Array.from(wordPool)]);
          questions.push({
            id: i + 1,
            type: 'missing_word',
            surah_number: s.number,
            surah_name: s.name_ar,
            prompt: `أكمل الكلمة الناقصة من سورة ${s.name_ar}:`,
            ayah_text: `${maskedWords.join(' ')} ﴿${targetAyah.numberInSurah}﴾`,
            options: shuffled,
            correct_index: shuffled.indexOf(correctWord),
          });
          continue;
        }
      }
    }

    // Fallback / which_surah (always works when >= 4 surahs exist, or uses extra surahs from DB)
    const targetAyah = s.ayahs[Math.floor(Math.random() * s.ayahs.length)]!;
    const otherSurahs = shuffleArray(parsedSurahs.filter((other) => other.number !== s.number)).slice(0, 3);
    if (otherSurahs.length < 3) {
      const extraRows = await db
        .prepare('SELECT number, name_ar FROM quran_surahs WHERE number != ? ORDER BY RANDOM() LIMIT 3')
        .bind(s.number)
        .all<{ number: number; name_ar: string }>();
      for (const er of extraRows.results) {
        if (otherSurahs.length < 3 && !otherSurahs.some((o) => o.number === er.number)) {
          otherSurahs.push({ number: er.number, name_ar: er.name_ar, ayahs: [] });
        }
      }
    }
    const surahOptions = shuffleArray([s.name_ar, ...otherSurahs.slice(0, 3).map((o) => o.name_ar)]);
    questions.push({
      id: i + 1,
      type: 'which_surah',
      surah_number: s.number,
      surah_name: s.name_ar,
      prompt: 'في أي سورة وردت هذه الآية الكريمة؟',
      ayah_text: targetAyah.text,
      options: surahOptions,
      correct_index: surahOptions.indexOf(s.name_ar),
    });
  }

  return {
    from_surah: fromMeta.number,
    from_surah_name: fromMeta.name_ar,
    to_surah: toMeta.number,
    to_surah_name: toMeta.name_ar,
    questions,
  };
}

export async function submitPlacementExam(
  db: D1Database,
  userId: number,
  params: {
    from_surah: number;
    answers: Array<{ correct_index: number; selected_index: number }>;
  }
) {
  const total = params.answers.length;
  const correctCount = params.answers.filter((a) => a.correct_index === a.selected_index).length;
  const score = total > 0 ? Math.round((correctCount / total) * 100) : 0;

  await db
    .prepare(
      `UPDATE students
       SET placement_score = ?, placement_surah = ?, placement_completed = 1
       WHERE user_id = ?`
    )
    .bind(score, params.from_surah, userId)
    .run();

  let levelLabel = 'مستوى تأسيسي — يُنصح بالمراجعة من السور القريبة من سورة الناس';
  if (score >= 80) {
    levelLabel = 'مستوى متقدم — حفظ متقن! يمكنك المتابعة من نفس السورة';
  } else if (score >= 60) {
    levelLabel = 'مستوى متوسط — يُنصح بمراجعة سريعة لبعض السور السابقة';
  }

  return {
    score,
    correct_count: correctCount,
    total_questions: total,
    level_label: levelLabel,
  };
}
