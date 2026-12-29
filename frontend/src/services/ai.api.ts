import { apiRequest } from './api';

export interface AiChatTurn {
  role: 'user' | 'model';
  text: string;
}

export type AiMode = 'qa' | 'coach' | 'tafsir' | 'mutashabihat' | 'kids';

export const aiApi = {
  status: () =>
    apiRequest<{
      enabled: boolean;
      has_gemini?: boolean;
      has_workers_ai?: boolean;
      active_provider?: string;
    }>('/api/ai/status'),
  chat: (payload: { message: string; lang: 'ar' | 'en'; history: AiChatTurn[]; mode?: AiMode }) =>
    apiRequest<{ reply: string; provider?: string; cited_sources?: string }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMethods: () =>
    apiRequest<{
      methods: Array<{ id: number; slug: string; name_ar: string; name_en: string; description_ar: string }>;
    }>('/api/ai/methods'),
};
