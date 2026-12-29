import { apiRequest } from './api';

export interface PortalSession {
  id: number;
  title: string;
  teacher_id: number;
  student_id: number | null;
  room_slug: string;
  scheduled_at: string;
  duration_minutes: number;
  type: 'class' | 'maqraa' | 'lesson';
  is_active: number;
  session_status: 'scheduled' | 'running' | 'completed' | 'cancelled';
  reschedule_status: string | null;
  reschedule_note: string | null;
  teacher_name: string | null;
  teacher_timezone: string;
  student_name: string | null;
  student_timezone: string | null;
  is_fee_exempt: number;
  study_mode: string;
  payment_status: 'none' | 'exempt' | 'paid' | 'unpaid';
}

export interface TimetableSlot {
  id: number;
  teacher_id: number;
  teacher_name: string;
  day_of_week: string;
  from_time: string;
  to_time: string;
  branch: string;
}

export interface InboxContact {
  id: number;
  name: string;
  role: 'admin' | 'teacher' | 'student';
  branch: string | null;
  phone: string | null;
  unread_count: number;
  last_message: string | null;
  last_message_at: string | null;
}

export interface InboxMessage {
  id: number;
  sender_id: number;
  recipient_id: number;
  body: string;
  is_read: number;
  created_at: string;
}

export interface UserProfileData {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  role: string;
  branch: string | null;
  country: string | null;
  timezone: string;
  date_of_birth: string | null;
  gender: string | null;
  created_at: string;
}

export const portalApi = {
  getCalendar: () =>
    apiRequest<{ user_timezone: string; sessions: PortalSession[] }>('/api/portal/calendar'),

  createSession: (payload: {
    title: string;
    scheduled_at: string;
    duration_minutes?: number;
    type?: 'class' | 'maqraa' | 'lesson';
    student_id?: number | null;
    teacher_id?: number | null;
    repeat_days?: number;
  }) => apiRequest<{ id: number; room_slug: string; created_count?: number }>('/api/portal/sessions', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),

  rescheduleSession: (id: number, payload: { new_scheduled_at?: string; note?: string }) =>
    apiRequest<{ updated: boolean }>(`/api/portal/sessions/${id}/reschedule`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSessionStatus: (id: number, status: 'scheduled' | 'running' | 'completed' | 'cancelled') =>
    apiRequest<{ updated: boolean }>(`/api/portal/sessions/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  getTimetable: (teacherId?: number) =>
    apiRequest<{ slots: TimetableSlot[] }>(
      teacherId ? `/api/portal/timetable?teacher_id=${teacherId}` : '/api/portal/timetable'
    ),

  addTimetableSlot: (payload: {
    day_of_week: string;
    from_time: string;
    to_time: string;
    branch?: string;
  }) =>
    apiRequest<{ id: number }>('/api/portal/timetable', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteTimetableSlot: (id: number) =>
    apiRequest<{ deleted: boolean }>(`/api/portal/timetable/${id}`, {
      method: 'DELETE',
    }),

  getContacts: () =>
    apiRequest<{ contacts: InboxContact[] }>('/api/portal/inbox/contacts'),

  getMessages: (partnerId: number) =>
    apiRequest<{ messages: InboxMessage[] }>(`/api/portal/inbox/messages/${partnerId}`),

  sendMessage: (recipientId: number, body: string) =>
    apiRequest<{ message: InboxMessage }>('/api/portal/inbox/messages', {
      method: 'POST',
      body: JSON.stringify({ recipient_id: recipientId, body }),
    }),

  getProfile: () =>
    apiRequest<{ profile: UserProfileData; completion_percent: number }>('/api/portal/profile'),

  updateProfile: (payload: {
    name?: string;
    phone?: string;
    email?: string;
    country?: string;
    timezone?: string;
    date_of_birth?: string;
    gender?: string;
  }) =>
    apiRequest<{ updated: boolean }>('/api/portal/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getClassReports: (studentId?: number) =>
    apiRequest<{
      reports: Array<{
        id: number;
        student_id: number;
        recitation_date: string;
        section_type: string;
        from_surah: number;
        from_ayah: number;
        to_surah: number;
        to_ayah: number;
        grade: string;
        notes: string | null;
        errors_hifz: number;
        errors_tashkeel: number;
        errors_tajweed: number;
        student_name: string;
        student_code: string;
        from_surah_name: string | null;
        to_surah_name: string | null;
      }>;
    }>(studentId ? `/api/portal/class-reports?student_id=${studentId}` : '/api/portal/class-reports'),

  updateClassReport: (id: number, payload: { notes?: string; grade?: string }) =>
    apiRequest<{ updated: boolean }>(`/api/portal/class-reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  sendHelpMessage: (message: string) =>
    apiRequest<{ sent: boolean }>('/api/portal/help', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  getTeacherSalary: () =>
    apiRequest<{
      salaries: Array<{
        id: number;
        month: string;
        base_salary: number;
        bonus: number;
        deductions: number;
        net_salary: number;
        status: string;
        paid_at: string | null;
        notes: string | null;
      }>;
      advances: Array<{
        id: number;
        amount: number;
        reason: string;
        status: string;
        created_at: string;
      }>;
      session_stats: {
        total_sessions: number;
        completed_sessions: number;
      };
    }>('/api/portal/teacher-salary'),

  changePassword: (payload: { current_password?: string; new_password: string }) =>
    apiRequest<{ changed: boolean }>('/api/portal/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
