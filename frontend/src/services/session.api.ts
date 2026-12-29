import type { OnlineSession } from '../types';
import { apiRequest } from './api';

export const sessionApi = {
  list: () => apiRequest<{ sessions: OnlineSession[] }>('/api/sessions'),
  getBySlug: (slug: string) => apiRequest<{ session: OnlineSession }>(`/api/sessions/${slug}`),
  create: (payload: { title: string; scheduled_at: string; type: 'class' | 'maqraa' | 'lesson' }) =>
    apiRequest<{ session: OnlineSession }>('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleActive: (id: number, is_active: boolean) =>
    apiRequest<{ updated: boolean }>(`/api/sessions/${id}/toggle`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active }),
    }),
  inviteStudents: (slug: string, student_ids: number[]) =>
    apiRequest<{ invited: number }>(`/api/sessions/${slug}/invite`, {
      method: 'POST',
      body: JSON.stringify({ student_ids }),
    }),
};
