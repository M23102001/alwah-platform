import type { DailyRecitation, PlacementQuestion, SurahExamRecord } from '../types';
import { apiRequest } from './api';

export interface StudentOverviewResponse {
  profile: {
    id: number;
    student_code: string;
    phone: string;
    parent_phone: string;
    current_surah: number;
    status: string;
    name: string;
    class_name: string | null;
    class_schedule: string | null;
    teacher_name: string | null;
    current_surah_name: string | null;
  };
  stats: {
    completed_surahs: number;
    total_recitations: number;
    average_score: number;
  };
  latest_recitation: (DailyRecitation & {
    next_surah_name?: string | null;
    next_madi1_surah_name?: string | null;
    next_madi2_surah_name?: string | null;
    next_madi3_surah_name?: string | null;
  }) | null;
  recitations?: DailyRecitation[];
  exams: SurahExamRecord[];
}

export const studentApi = {
  getOverview: () => apiRequest<StudentOverviewResponse>('/api/student/overview'),
  getRecitations: (date?: string) => {
    const qs = date ? `?date=${encodeURIComponent(date)}` : '';
    return apiRequest<{ recitations: DailyRecitation[] }>(`/api/student/recitations${qs}`);
  },
  generatePlacementExam: (fromSurah?: number) =>
    apiRequest<{
      from_surah: number;
      from_surah_name: string;
      to_surah: number;
      to_surah_name: string;
      questions: PlacementQuestion[];
    }>('/api/student/placement-exam/generate', {
      method: 'POST',
      body: JSON.stringify(fromSurah ? { from_surah: fromSurah } : {}),
    }),
  submitPlacementExam: (payload: {
    from_surah: number;
    answers: Array<{ correct_index: number; selected_index: number }>;
  }) =>
    apiRequest<{
      score: number;
      correct_count: number;
      total_questions: number;
      level_label: string;
    }>('/api/student/placement-exam/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
