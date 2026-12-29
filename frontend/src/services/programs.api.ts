import { apiRequest } from './api';

export type ProgramCategory = 'quran_ijazah' | 'tajweed_course' | 'hadith_ijazah';
export type EnrollmentStatus = 'pending' | 'approved' | 'active' | 'completed' | 'rejected';

export interface ScientificProgram {
  id: number;
  title: string;
  category: ProgramCategory;
  description: string;
  target_audience: string;
  age_group: string;
  conditions: string;
  duration: string;
  fees: string;
  teacher_name: string;
  sanad_details: string;
  riwayat_or_books: string;
  levels_text: string;
  is_active: number;
  created_at: string;
}

export interface ProgramEnrollment {
  id: number;
  program_id: number;
  program_title?: string;
  program_category?: ProgramCategory;
  student_id: number | null;
  applicant_name: string;
  applicant_phone: string;
  age: number | null;
  current_level: string;
  notes: string;
  status: EnrollmentStatus;
  created_at: string;
}

export const programsApi = {
  list: (includeAll = false) =>
    apiRequest<{ programs: ScientificProgram[] }>(`/api/programs${includeAll ? '?all=1' : ''}`),

  enroll: (
    programId: number,
    payload: {
      applicant_name: string;
      applicant_phone: string;
      age?: number | null;
      current_level?: string;
      notes?: string;
    }
  ) =>
    apiRequest<{ enrollment: ProgramEnrollment }>(`/api/programs/${programId}/enroll`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminCreate: (payload: Partial<ScientificProgram> & { title: string; category: ProgramCategory }) =>
    apiRequest<{ program: ScientificProgram }>('/api/admin/programs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminUpdate: (id: number, payload: Partial<ScientificProgram>) =>
    apiRequest<{ program: ScientificProgram }>(`/api/admin/programs/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminDelete: (id: number) =>
    apiRequest<{ deleted: boolean }>(`/api/admin/programs/${id}`, {
      method: 'DELETE',
    }),

  adminListEnrollments: () =>
    apiRequest<{ enrollments: ProgramEnrollment[] }>('/api/admin/program-enrollments'),

  adminUpdateEnrollment: (id: number, status: EnrollmentStatus) =>
    apiRequest<{ enrollment: ProgramEnrollment }>(`/api/admin/program-enrollments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
};
