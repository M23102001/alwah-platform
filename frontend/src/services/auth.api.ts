import type { AuthUser } from '../types';
import { apiRequest } from './api';

export interface RegisterPayload {
  name: string;
  phone: string;
  email?: string;
  parent_phone?: string;
  attendance_mode: 'online' | 'offline';
  branch?: 'المنشأة الجديدة' | 'تاج العجم';
  age?: number;
  education_stage?: string;
  education_type?: 'azhar' | 'general';
  country?: string;
  governorate?: string;
  village?: string;
  current_surah?: number;
  password: string;
}

export const authApi = {
  getProviders: () =>
    apiRequest<{ google_enabled: boolean; google_client_id: string | null }>('/api/auth/providers'),
  login: (phone: string, password: string) =>
    apiRequest<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    }),
  register: (payload: RegisterPayload) =>
    apiRequest<{ user: AuthUser; needs_placement_exam?: boolean }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  googleAuth: (credential: string) =>
    apiRequest<{ user: AuthUser }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential }),
    }),
  logout: () =>
    apiRequest<{ message: string }>('/api/auth/logout', {
      method: 'POST',
    }),
  forgotPassword: (identifier: string) =>
    apiRequest<{ message: string; accounts_count: number }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    }),
  resetPassword: (payload: { identifier: string; otp_code: string; new_password: string }) =>
    apiRequest<{ reset: boolean }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => apiRequest<{ user: AuthUser | null }>('/api/auth/me'),
};
