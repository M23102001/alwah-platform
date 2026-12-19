import { AppError } from '../utils/response';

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
