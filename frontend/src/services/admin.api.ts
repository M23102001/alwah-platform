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
  getStudentReport: (month?: string) => {
    const qs = month ? `?month=${encodeURIComponent(month)}` : '';
    return apiRequest<{ students: StudentRankRow[]; month: string }>(
      `/api/admin/reports/students${qs}`
    );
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
    class_id?: number | null;
    student_code?: string;
    parent_phone?: string;
    current_surah?: number;
    attendance_mode?: 'online' | 'offline';
    fee_type?: 'paid' | 'exempt';
    monthly_fee?: number;
  }) =>
    apiRequest<{ id: number; student_code?: string }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  bulkStudents: (payload: {
    names: string[];
    class_id?: number | null;
    attendance_mode: 'online' | 'offline';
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
};
