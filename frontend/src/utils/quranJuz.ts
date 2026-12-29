export interface JuzMeta {
  number: number;
  name: string;
  startSurah: number;
  startAyah: number;
  endSurah: number;
  endAyah: number;
}

export const QURAN_JUZ_LIST: JuzMeta[] = [
  { number: 1, name: 'الجزء 1 (الم)', startSurah: 1, startAyah: 1, endSurah: 2, endAyah: 141 },
  { number: 2, name: 'الجزء 2 (سيقول)', startSurah: 2, startAyah: 142, endSurah: 2, endAyah: 252 },
  { number: 3, name: 'الجزء 3 (تلك الرسل)', startSurah: 2, startAyah: 253, endSurah: 3, endAyah: 92 },
  { number: 4, name: 'الجزء 4 (لن تنالوا)', startSurah: 3, startAyah: 93, endSurah: 4, endAyah: 23 },
  { number: 5, name: 'الجزء 5 (والمحصنات)', startSurah: 4, startAyah: 24, endSurah: 4, endAyah: 147 },
  { number: 6, name: 'الجزء 6 (لا يحب الله)', startSurah: 4, startAyah: 148, endSurah: 5, endAyah: 81 },
  { number: 7, name: 'الجزء 7 (وإذا سمعوا)', startSurah: 5, startAyah: 82, endSurah: 6, endAyah: 110 },
  { number: 8, name: 'الجزء 8 (ولو أننا)', startSurah: 6, startAyah: 111, endSurah: 7, endAyah: 87 },
  { number: 9, name: 'الجزء 9 (قال الملأ)', startSurah: 7, startAyah: 88, endSurah: 8, endAyah: 40 },
  { number: 10, name: 'الجزء 10 (واعلموا)', startSurah: 8, startAyah: 41, endSurah: 9, endAyah: 92 },
  { number: 11, name: 'الجزء 11 (يعتذرون)', startSurah: 9, startAyah: 93, endSurah: 11, endAyah: 5 },
  { number: 12, name: 'الجزء 12 (وما من دابة)', startSurah: 11, startAyah: 6, endSurah: 12, endAyah: 52 },
  { number: 13, name: 'الجزء 13 (وما أبرئ)', startSurah: 12, startAyah: 53, endSurah: 14, endAyah: 52 },
  { number: 14, name: 'الجزء 14 (ربما)', startSurah: 15, startAyah: 1, endSurah: 16, endAyah: 128 },
  { number: 15, name: 'الجزء 15 (سبحان الذي)', startSurah: 17, startAyah: 1, endSurah: 18, endAyah: 74 },
  { number: 16, name: 'الجزء 16 (قال ألم)', startSurah: 18, startAyah: 75, endSurah: 20, endAyah: 135 },
  { number: 17, name: 'الجزء 17 (اقترب للناس)', startSurah: 21, startAyah: 1, endSurah: 22, endAyah: 78 },
  { number: 18, name: 'الجزء 18 (قد أفلح)', startSurah: 23, startAyah: 1, endSurah: 25, endAyah: 20 },
  { number: 19, name: 'الجزء 19 (وقال الذين)', startSurah: 25, startAyah: 21, endSurah: 27, endAyah: 55 },
  { number: 20, name: 'الجزء 20 (أمن خلق)', startSurah: 27, startAyah: 56, endSurah: 29, endAyah: 45 },
  { number: 21, name: 'الجزء 21 (اتل ما أوحي)', startSurah: 29, startAyah: 46, endSurah: 33, endAyah: 30 },
  { number: 22, name: 'الجزء 22 (ومن يقنت)', startSurah: 33, startAyah: 31, endSurah: 36, endAyah: 27 },
  { number: 23, name: 'الجزء 23 (وما لي)', startSurah: 36, startAyah: 28, endSurah: 39, endAyah: 31 },
  { number: 24, name: 'الجزء 24 (فمن أظلم)', startSurah: 39, startAyah: 32, endSurah: 41, endAyah: 46 },
  { number: 25, name: 'الجزء 25 (إليه يرد)', startSurah: 41, startAyah: 47, endSurah: 45, endAyah: 37 },
  { number: 26, name: 'الجزء 26 (حم)', startSurah: 46, startAyah: 1, endSurah: 51, endAyah: 30 },
  { number: 27, name: 'الجزء 27 (قال فما خطبكم)', startSurah: 51, startAyah: 31, endSurah: 57, endAyah: 29 },
  { number: 28, name: 'الجزء 28 (قد سمع الله)', startSurah: 58, startAyah: 1, endSurah: 66, endAyah: 12 },
  { number: 29, name: 'الجزء 29 (تبارك الذي)', startSurah: 67, startAyah: 1, endSurah: 77, endAyah: 50 },
  { number: 30, name: 'الجزء 30 (عم يتساءلون)', startSurah: 78, startAyah: 1, endSurah: 114, endAyah: 6 },
];

export function computeNextRange(
  surahs: Array<{ number: number; ayah_count: number }>,
  currSurah: number | null | undefined,
  currFrom: number | null | undefined,
  currTo: number | null | undefined
): { surah: number | null; from: number | null; to: number | null } {
  if (!currSurah || !currTo || surahs.length === 0) {
    return { surah: null, from: null, to: null };
  }
  const meta = surahs.find((s) => s.number === currSurah);
  if (!meta) return { surah: null, from: null, to: null };

  const chunk = Math.max(1, currTo - (currFrom ?? 1) + 1);
  if (currTo < meta.ayah_count) {
    return {
      surah: currSurah,
      from: currTo + 1,
      to: Math.min(meta.ayah_count, currTo + chunk),
    };
  }
  const prevSurahNum = currSurah > 1 ? currSurah - 1 : 1;
  const prevMeta = surahs.find((s) => s.number === prevSurahNum);
  return {
    surah: prevSurahNum,
    from: 1,
    to: Math.min(chunk, prevMeta?.ayah_count ?? 10),
  };
}

export function getRubRangeForJuz(
  surahs: Array<{ number: number; ayah_count: number }>,
  juzNumber: number,
  rubNumber: number
): { surah: number; from: number; to: number; label: string } | null {
  const juz = QURAN_JUZ_LIST.find((j) => j.number === juzNumber);
  if (!juz) return null;
  const rub = Math.max(1, Math.min(8, rubNumber));

  // Collect all ayahs in this juz across its surahs
  const segments: Array<{ surah: number; from: number; to: number; count: number }> = [];
  let totalAyahs = 0;
  for (let s = juz.startSurah; s <= juz.endSurah; s++) {
    const meta = surahs.find((m) => m.number === s);
    const maxAyah = meta?.ayah_count ?? 1;
    const from = s === juz.startSurah ? juz.startAyah : 1;
    const to = s === juz.endSurah ? Math.min(juz.endAyah, maxAyah) : maxAyah;
    if (to >= from) {
      const count = to - from + 1;
      segments.push({ surah: s, from, to, count });
      totalAyahs += count;
    }
  }
  if (totalAyahs === 0) return null;

  const startIdx = Math.floor(((rub - 1) * totalAyahs) / 8);
  const endIdx = Math.max(startIdx, Math.floor((rub * totalAyahs) / 8) - 1);

  let acc = 0;
  let pickedSurah = segments[0]!.surah;
  let pickedFrom = segments[0]!.from;
  let pickedTo = segments[0]!.to;

  for (const seg of segments) {
    const segStart = acc;
    const segEnd = acc + seg.count - 1;
    if (startIdx >= segStart && startIdx <= segEnd) {
      pickedSurah = seg.surah;
      pickedFrom = seg.from + (startIdx - segStart);
      const localEnd = Math.min(segEnd, endIdx);
      pickedTo = seg.from + (localEnd - segStart);
      break;
    }
    acc += seg.count;
  }

  return {
    surah: pickedSurah,
    from: pickedFrom,
    to: pickedTo,
    label: `الجزء ${juzNumber} — الربع ${rub}`,
  };
}
