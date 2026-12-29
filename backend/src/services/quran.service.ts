import { AppError } from '../utils/response';
import { getPageRange, MUSHAF_TOTAL_PAGES } from '../utils/mushafPages';

export interface SurahMeta {
  number: number;
  name_ar: string;
  ayah_count: number;
}

export interface AyahItem {
  numberInSurah: number;
  text: string;
}

export interface SurahDetail extends SurahMeta {
  ayahs: AyahItem[];
}

export async function listSurahs(db: D1Database): Promise<SurahMeta[]> {
  const result = await db
    .prepare('SELECT number, name_ar, ayah_count FROM quran_surahs ORDER BY number ASC')
    .all<SurahMeta>();
  return result.results;
}

export async function getSurahByNumber(db: D1Database, surahNumber: number): Promise<SurahDetail> {
  const row = await db
    .prepare('SELECT number, name_ar, ayah_count, ayahs_json FROM quran_surahs WHERE number = ?')
    .bind(surahNumber)
    .first<SurahMeta & { ayahs_json: string }>();

  if (!row) {
    throw new AppError('السورة غير موجودة', 404, 'SURAH_NOT_FOUND');
  }

  let ayahs: AyahItem[] = [];
  try {
    ayahs = JSON.parse(row.ayahs_json) as AyahItem[];
  } catch {
    ayahs = [];
  }

  return {
    number: row.number,
    name_ar: row.name_ar,
    ayah_count: row.ayah_count,
    ayahs,
  };
}

export interface MushafPageSection {
  surahNumber: number;
  name_ar: string;
  ayah_count: number;
  ayahs: AyahItem[];
}

export interface MushafPageData {
  page: number;
  total_pages: number;
  sections: MushafPageSection[];
}

export async function getMushafPage(db: D1Database, pageNumber: number): Promise<MushafPageData> {
  const { page, startSurah, startAyah, endSurah, endAyah } = getPageRange(pageNumber);

  const result = await db
    .prepare(
      'SELECT number, name_ar, ayah_count, ayahs_json FROM quran_surahs WHERE number BETWEEN ? AND ? ORDER BY number ASC'
    )
    .bind(startSurah, endSurah)
    .all<SurahMeta & { ayahs_json: string }>();

  const sections: MushafPageSection[] = [];
  for (const row of result.results) {
    let allAyahs: AyahItem[] = [];
    try {
      allAyahs = JSON.parse(row.ayahs_json) as AyahItem[];
    } catch {
      allAyahs = [];
    }

    const filtered = allAyahs.filter((a) => {
      if (row.number === startSurah && a.numberInSurah < startAyah) return false;
      if (row.number === endSurah && a.numberInSurah > endAyah) return false;
      return true;
    });

    if (filtered.length > 0) {
      sections.push({
        surahNumber: row.number,
        name_ar: row.name_ar,
        ayah_count: row.ayah_count,
        ayahs: filtered,
      });
    }
  }

  return {
    page,
    total_pages: MUSHAF_TOTAL_PAGES,
    sections,
  };
}
