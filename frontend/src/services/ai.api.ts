import { apiRequest } from './api';

export interface AiChatTurn {
  role: 'user' | 'model';
  text: string;
}

export const aiApi = {
  status: () => apiRequest<{ enabled: boolean }>('/api/ai/status'),
  chat: (payload: { message: string; lang: 'ar' | 'en'; history: AiChatTurn[] }) =>
    apiRequest<{ reply: string }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
