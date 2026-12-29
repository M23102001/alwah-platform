import type { SurahMeta } from '../types';
import { apiRequest } from './api';

export interface AyahItem {
  numberInSurah: number;
  text: string;
}

export interface SurahDetail extends SurahMeta {
  ayahs: AyahItem[];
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

export const quranApi = {
  listSurahs: () => apiRequest<{ surahs: SurahMeta[] }>('/api/quran/surahs'),
  getSurah: (number: number) => apiRequest<{ surah: SurahDetail }>(`/api/quran/surahs/${number}`),
  getPage: (page: number) => apiRequest<{ mushafPage: MushafPageData }>(`/api/quran/pages/${page}`),
};
