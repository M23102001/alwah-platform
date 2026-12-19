import type { SurahMeta } from '../types';
import { apiRequest } from './api';

export interface AyahItem {
  numberInSurah: number;
  text: string;
}

export interface SurahDetail extends SurahMeta {
  ayahs: AyahItem[];
}

export const quranApi = {
  listSurahs: () => apiRequest<{ surahs: SurahMeta[] }>('/api/quran/surahs'),
  getSurah: (number: number) => apiRequest<{ surah: SurahDetail }>(`/api/quran/surahs/${number}`),
};
