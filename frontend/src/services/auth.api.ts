import type { AuthUser } from '../types';
import { apiRequest } from './api';

export interface RegisterPayload {
  name: string;
  phone: string;
  parent_phone?: string;
  attendance_mode: 'online' | 'offline';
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
  me: () => apiRequest<{ user: AuthUser | null }>('/api/auth/me'),
};
