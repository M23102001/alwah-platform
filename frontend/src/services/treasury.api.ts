import { apiRequest } from './api';

export interface TreasurySummary {
  month: string;
  branch?: string;
  expected_tuition: number;
  collected_tuition: number;
  revision_collected: number;
  remaining_tuition: number;
  paid_count: number;
  unpaid_count: number;
  exempt_count: number;
  total_income: number;
  total_expenses: number;
  expected_salaries: number;
  paid_salaries: number;
  open_advances: number;
  net_safe: number;
  branches_breakdown?: Array<{
    branch: string;
    expected_tuition: number;
    total_income: number;
    total_expenses: number;
    open_advances: number;
    net_safe: number;
  }>;
  collectors: Array<{
    collector_id: number;
    collector_name: string;
    collected: number;
    expenses: number;
    net_cash: number;
  }>;
  paid_students: Array<{
    student_id: number;
    name: string;
    student_code: string;
    monthly_fee: number;
    paid_amount: number;
    revision_amount: number;
  }>;
  unpaid_students: Array<{
    student_id: number;
    name: string;
    student_code: string;
    attendance_mode: 'online' | 'offline';
    monthly_fee: number;
    paid_amount: number;
    remaining: number;
  }>;
  recent_payments: Array<{
    id: number;
    student_id: number;
    student_name: string;
    student_code: string;
    month: string;
    fee_kind: 'monthly' | 'revision' | 'other';
    amount: number;
    collector_name: string | null;
    notes: string;
    paid_at: string;
  }>;
  advances: Array<{
    id: number;
    user_id: number;
    staff_name: string;
    staff_role: string;
    amount: number;
    month: string;
    reason: string;
    status: 'open' | 'deducted' | 'repaid';
    created_at: string;
  }>;
}

export const treasuryApi = {
  getSummary: (month: string, branch?: string) => {
    const qs = new URLSearchParams({ month });
    if (branch && branch !== 'all') qs.set('branch', branch);
    return apiRequest<{ summary: TreasurySummary }>(`/api/treasury/summary?${qs.toString()}`);
  },

  recordPayment: (payload: {
    student_id: number;
    month: string;
    fee_kind: 'monthly' | 'revision' | 'other';
    amount: number;
    notes?: string;
    paid_at?: string;
  }) =>
    apiRequest<{ recorded: boolean }>('/api/treasury/payments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  recordDonation: (payload: { donor_name?: string; amount: number; date?: string; notes?: string; branch?: string }) =>
    apiRequest<{ recorded: boolean }>('/api/treasury/donations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createAdvance: (payload: { user_id: number; amount: number; month: string; reason?: string }) =>
    apiRequest<{ advance: unknown }>('/api/treasury/advances', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdvanceStatus: (id: number, status: 'open' | 'deducted' | 'repaid') =>
    apiRequest<{ advance: unknown }>(`/api/treasury/advances/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
};
