import { getSurahByNumber, listSurahs } from '../services/quran.service';
import type { AppContext } from '../types/env';
import { AppError, ok } from '../utils/response';

export async function listSurahsController(c: AppContext) {
  const surahs = await listSurahs(c.env.DB);
  c.header('Cache-Control', 'public, max-age=86400');
  return ok(c, { surahs });
}

export async function getSurahController(c: AppContext) {
  const num = Number(c.req.param('number'));
  if (!Number.isInteger(num) || num < 1 || num > 114) {
    throw new AppError('رقم السورة يجب أن يكون بين 1 و 114', 400, 'INVALID_SURAH_NUMBER');
  }
  const surah = await getSurahByNumber(c.env.DB, num);
  c.header('Cache-Control', 'public, max-age=86400');
  return ok(c, { surah });
}
