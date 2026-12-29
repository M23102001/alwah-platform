import type {
  DailyAttendanceResponse,
  DailyRecitation,
  ExamDifficulty,
  ExamQuestion,
  QuestionResult,
  RecitationGrade,
  TeacherStudent,
} from '../types';
import { apiRequest } from './api';

export interface CreateRecitationPayload {
  student_id: number;
  date: string;
  lawh_surah?: number | null;
  lawh_from?: number | null;
  lawh_to?: number | null;
  lawh_grade?: RecitationGrade | null;
  lawh_range_label?: string | null;
  madi1_surah?: number | null;
  madi1_from?: number | null;
  madi1_to?: number | null;
  madi1_grade?: RecitationGrade | null;
  madi1_range_label?: string | null;
  madi2_surah?: number | null;
  madi2_from?: number | null;
  madi2_to?: number | null;
  madi2_grade?: RecitationGrade | null;
  madi2_range_label?: string | null;
  madi3_surah?: number | null;
  madi3_from?: number | null;
  madi3_to?: number | null;
  madi3_grade?: RecitationGrade | null;
  madi3_range_label?: string | null;
  next_surah?: number | null;
  next_from?: number | null;
  next_to?: number | null;
  next_lawh_range_label?: string | null;
  next_madi1_surah?: number | null;
  next_madi1_from?: number | null;
  next_madi1_to?: number | null;
  next_madi1_range_label?: string | null;
  next_madi2_surah?: number | null;
  next_madi2_from?: number | null;
  next_madi2_to?: number | null;
  next_madi2_range_label?: string | null;
  next_madi3_surah?: number | null;
  next_madi3_from?: number | null;
  next_madi3_to?: number | null;
  next_madi3_range_label?: string | null;
  next_assignment?: string;
  notes?: string;
}

export const teacherApi = {
  listClasses: () =>
    apiRequest<{ classes: Array<{ id: number; name: string; schedule: string }> }>(
      '/api/teacher/classes'
    ),
  getGradingSettings: () =>
    apiRequest<{
      rules: {
        hifz_weight: number;
        tajweed_weight: number;
        tashkeel_weight: number;
        min_excellent: number;
        min_very_good: number;
        min_good: number;
        min_acceptable: number;
      };
    }>('/api/teacher/grading-settings'),
  listStudents: (search?: string, classId?: number | '') => {
    const sp = new URLSearchParams();
    if (search) sp.set('search', search);
    if (classId) sp.set('classId', String(classId));
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return apiRequest<{ students: TeacherStudent[] }>(`/api/teacher/students${qs}`);
  },
  getDailyAttendance: (date?: string, classId?: number | '') => {
    const sp = new URLSearchParams();
    if (date) sp.set('date', date);
    if (classId) sp.set('classId', String(classId));
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return apiRequest<DailyAttendanceResponse>(`/api/teacher/attendance${qs}`);
  },
  getStudentRecitations: (studentId: number) =>
    apiRequest<{ recitations: DailyRecitation[] }>(`/api/teacher/students/${studentId}/recitations`),
  getStudentDue: (studentId: number, date?: string) => {
    const qs = date ? `?date=${encodeURIComponent(date)}` : '';
    return apiRequest<{
      today_recitation: DailyRecitation | null;
      last_recitation: (DailyRecitation & { next_surah_name?: string | null }) | null;
    }>(`/api/teacher/students/${studentId}/due${qs}`);
  },
  updateStudent: (studentId: number, payload: Record<string, unknown>) =>
    apiRequest<{ updated: boolean }>(`/api/teacher/students/${studentId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  saveRecitationSlot: (payload: {
    student_id: number;
    date: string;
    slot: 'lawh' | 'madi1' | 'madi2' | 'madi3' | 'next' | 'notes';
    surah?: number | null;
    from?: number | null;
    to?: number | null;
    grade?: RecitationGrade | null;
    next_surah?: number | null;
    next_from?: number | null;
    next_to?: number | null;
    next_madi1_surah?: number | null;
    next_madi1_from?: number | null;
    next_madi1_to?: number | null;
    next_madi2_surah?: number | null;
    next_madi2_from?: number | null;
    next_madi2_to?: number | null;
    next_madi3_surah?: number | null;
    next_madi3_from?: number | null;
    next_madi3_to?: number | null;
    next_assignment?: string;
    range_label?: string | null;
    next_lawh_range_label?: string | null;
    next_madi1_range_label?: string | null;
    next_madi2_range_label?: string | null;
    next_madi3_range_label?: string | null;
    slot_errors?: {
      hifz: number;
      tashkeel: number;
      tajweed: number;
      score_pct: number;
    };
    notes?: string;
  }) =>
    apiRequest<{
      id: number;
      slot: string;
      reached_end_of_surah: boolean;
      surah_number: number;
      surah_name: string;
    }>('/api/teacher/recitations/slot', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createRecitation: (payload: CreateRecitationPayload) =>
    apiRequest<{
      id: number;
      reached_end_of_surah: boolean;
      surah_number: number;
      surah_name: string;
    }>('/api/teacher/recitations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  generateExam: (payload: {
    student_id: number;
    surah_number: number;
    difficulty: ExamDifficulty;
  }) =>
    apiRequest<{
      surah_number: number;
      surah_name: string;
      difficulty: ExamDifficulty;
      questions: ExamQuestion[];
    }>('/api/teacher/exams/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitExam: (payload: {
    student_id: number;
    surah_number: number;
    difficulty: ExamDifficulty;
    questions: Array<ExamQuestion & { result: QuestionResult }>;
  }) =>
    apiRequest<{
      id: number;
      score: number;
      passed: boolean;
    }>('/api/teacher/exams/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
