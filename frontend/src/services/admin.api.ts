import type {
  AdminClassRow,
  AdminKpis,
  AdminUserRow,
  FinanceRecord,
  SalaryRecord,
  StudentRankRow,
  UserRole,
} from '../types';
import { apiRequest } from './api';

export const adminApi = {
  getKpis: (month?: string) => {
    const qs = month ? `?month=${encodeURIComponent(month)}` : '';
    return apiRequest<{ kpis: AdminKpis; month: string }>(`/api/admin/kpis${qs}`);
  },
  getStudentReport: (params?: {
    month?: string;
    fromDate?: string;
    toDate?: string;
    mode?: 'all' | 'online' | 'offline';
    studentId?: number;
  } | string) => {
    const p = typeof params === 'string' ? { month: params } : (params ?? {});
    const search = new URLSearchParams();
    if (p.month) search.set('month', p.month);
    if (p.fromDate) search.set('fromDate', p.fromDate);
    if (p.toDate) search.set('toDate', p.toDate);
    if (p.mode) search.set('mode', p.mode);
    if (p.studentId) search.set('studentId', String(p.studentId));
    const qs = search.toString() ? `?${search.toString()}` : '';
    return apiRequest<{ students: Array<StudentRankRow & {
      present_days?: number;
      absent_days?: number;
      attendance_rate?: number;
      last_recitation_date?: string | null;
      country?: string | null;
      governorate?: string | null;
      village?: string | null;
    }>; month: string }>(`/api/admin/reports/students${qs}`);
  },
  getTeacherReport: (params?: {
    month?: string;
    fromDate?: string;
    toDate?: string;
    teacherId?: number;
  }) => {
    const search = new URLSearchParams();
    if (params?.month) search.set('month', params.month);
    if (params?.fromDate) search.set('fromDate', params.fromDate);
    if (params?.toDate) search.set('toDate', params.toDate);
    if (params?.teacherId) search.set('teacherId', String(params.teacherId));
    const qs = search.toString() ? `?${search.toString()}` : '';
    return apiRequest<{
      teachers: Array<{
        teacher_id: number;
        name: string;
        phone: string | null;
        role: string;
        present_days: number;
        absent_days: number;
        working_days: number;
        attendance_rate: number;
        recitations_logged: number;
        students_taught: number;
        last_active_date: string | null;
      }>;
      month: string;
    }>(`/api/admin/reports/teachers${qs}`);
  },
  getFinanceReport: (params?: { month?: string; fromDate?: string; toDate?: string }) => {
    const search = new URLSearchParams();
    if (params?.month) search.set('month', params.month);
    if (params?.fromDate) search.set('fromDate', params.fromDate);
    if (params?.toDate) search.set('toDate', params.toDate);
    const qs = search.toString() ? `?${search.toString()}` : '';
    return apiRequest<{
      report: {
        from: string;
        to: string;
        total_income: number;
        total_expenses: number;
        net_balance: number;
        income_rows: FinanceRecord[];
        expense_rows: FinanceRecord[];
        daily_summary: Array<{ date: string; income: number; expense: number; net: number }>;
      };
      month: string;
    }>(`/api/admin/reports/finances${qs}`);
  },
  listUsers: (role?: UserRole) => {
    const qs = role ? `?role=${role}` : '';
    return apiRequest<{ users: AdminUserRow[] }>(`/api/admin/users${qs}`);
  },
  createUser: (payload: {
    name: string;
    phone?: string;
    password?: string;
    role: UserRole;
    branch?: 'المنشأة الجديدة' | 'تاج العجم';
    class_id?: number | null;
    student_code?: string;
    parent_phone?: string;
    current_surah?: number;
    attendance_mode?: 'online' | 'offline';
    fee_type?: 'paid' | 'exempt';
    monthly_fee?: number;
    family_code?: string | null;
    education_stage?: string;
  }) =>
    apiRequest<{ id: number; student_code?: string }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  bulkStudents: (payload: {
    names: string[];
    class_id?: number | null;
    attendance_mode: 'online' | 'offline';
    branch?: 'المنشأة الجديدة' | 'تاج العجم';
    fee_type: 'paid' | 'exempt';
    monthly_fee?: number;
  }) =>
    apiRequest<{ students: Array<{ id: number; name: string; student_code: string }> }>(
      '/api/admin/users/bulk-students',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  updateUser: (
    id: number,
    payload: {
      name?: string;
      phone?: string;
      password?: string;
      is_active?: boolean;
      can_collect_fees?: boolean;
      branch?: 'المنشأة الجديدة' | 'تاج العجم';
      family_code?: string | null;
      class_id?: number | null;
      parent_phone?: string;
      current_surah?: number;
      status?: 'active' | 'inactive' | 'graduated';
      attendance_mode?: 'online' | 'offline';
      fee_type?: 'paid' | 'exempt';
      monthly_fee?: number;
    }
  ) =>
    apiRequest<{ updated: boolean }>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteUser: (id: number) =>
    apiRequest<{ deleted: boolean }>(`/api/admin/users/${id}`, { method: 'DELETE' }),

  listClasses: () => apiRequest<{ classes: AdminClassRow[] }>('/api/admin/classes'),
  createClass: (payload: { name: string; teacher_id?: number | null; schedule: string }) =>
    apiRequest<{ id: number }>('/api/admin/classes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteClass: (id: number) =>
    apiRequest<{ deleted: boolean }>(`/api/admin/classes/${id}`, { method: 'DELETE' }),

  listFinances: (params?: { month?: string; type?: 'income' | 'expense' | '' }) => {
    const sp = new URLSearchParams();
    if (params?.month) sp.set('month', params.month);
    if (params?.type) sp.set('type', params.type);
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return apiRequest<{ finances: FinanceRecord[] }>(`/api/admin/finances${qs}`);
  },
  createFinance: (payload: {
    type: 'income' | 'expense';
    category: string;
    amount: number;
    description?: string;
    date: string;
  }) =>
    apiRequest<{ id: number }>('/api/admin/finances', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteFinance: (id: number) =>
    apiRequest<{ deleted: boolean }>(`/api/admin/finances/${id}`, { method: 'DELETE' }),

  listSalaries: (month?: string) => {
    const qs = month ? `?month=${encodeURIComponent(month)}` : '';
    return apiRequest<{ salaries: SalaryRecord[] }>(`/api/admin/salaries${qs}`);
  },
  createSalary: (payload: {
    user_id: number;
    base_salary: number;
    bonuses: number;
    deductions: number;
    month: string;
    paid_status: 'pending' | 'paid';
  }) =>
    apiRequest<{ id: number }>('/api/admin/salaries', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSalary: (id: number, payload: { paid_status: 'pending' | 'paid' }) =>
    apiRequest<{ updated: boolean }>(`/api/admin/salaries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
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
    }>('/api/admin/grading-settings'),
  updateGradingSettings: (rules: {
    hifz_weight: number;
    tajweed_weight: number;
    tashkeel_weight: number;
    min_excellent: number;
    min_very_good: number;
    min_good: number;
    min_acceptable: number;
  }) =>
    apiRequest<{ rules: typeof rules }>('/api/admin/grading-settings', {
      method: 'PUT',
      body: JSON.stringify(rules),
    }),
  listPasswordResets: () =>
    apiRequest<{
      resets: Array<{
        id: number;
        user_id: number;
        user_name: string;
        user_phone: string | null;
        identifier: string;
        role: string;
        otp_code: string;
        status: string;
        expires_at: string;
        created_at: string;
      }>;
    }>('/api/admin/password-resets'),
  listTeacherAttendance: (date: string) =>
    apiRequest<{
      records: Array<{
        teacher_id: number;
        name: string;
        phone: string | null;
        role: string;
        date: string;
        check_in_time: string | null;
        check_out_time: string | null;
        status: 'present' | 'absent' | 'excused' | null;
        notes: string;
      }>;
      date: string;
    }>(`/api/admin/teacher-attendance?date=${encodeURIComponent(date)}`),
  upsertTeacherAttendance: (payload: {
    teacher_id: number;
    date: string;
    check_in_time?: string | null;
    check_out_time?: string | null;
    status: 'present' | 'absent' | 'excused';
    notes?: string;
  }) =>
    apiRequest<{ record: unknown }>('/api/admin/teacher-attendance', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getNotifications: () =>
    apiRequest<{
      notifications: Array<{
        id: number;
        type: string;
        title: string;
        message: string;
        is_read: number;
        created_at: string;
      }>;
      unread_count: number;
    }>('/api/admin/notifications'),
  markNotificationsRead: (id?: number) =>
    apiRequest<{ updated: boolean }>('/api/admin/notifications/read', {
      method: 'POST',
      body: JSON.stringify(id ? { id } : {}),
    }),
};
