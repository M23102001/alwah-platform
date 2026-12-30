import { API_BASE, apiRequest } from './api';

export interface AiChatTurn {
  role: 'user' | 'model';
  text: string;
}

export type AiMode = 'qa' | 'coach' | 'tafsir' | 'mutashabihat' | 'kids';
export type AgentMode = AiMode | 'analyst';

export interface AgentAttachment {
  id: string;
  name: string;
  mime: string;
  kind: 'image' | 'pdf' | 'text';
  dataUrl?: string;
  text?: string;
  size?: number;
}

export interface AgentPreviewRow {
  label: string;
  value: string;
}

export type AgentOperationStatus = 'running' | 'done' | 'error';

export interface AgentOperation {
  id: string;
  title: string;
  status: AgentOperationStatus;
  detail?: string;
  icon?: string;
  preview?: AgentPreviewRow[];
  output?: string;
  durationMs?: number;
}

export type AgentStreamEvent =
  | { type: 'start'; run_id: string; provider: string }
  | { type: 'plan'; steps: Array<{ id: string; title: string }> }
  | {
      type: 'step';
      id: string;
      title: string;
      status: AgentOperationStatus;
      detail?: string;
      icon?: string;
      preview?: AgentPreviewRow[];
      output?: string;
      duration_ms?: number;
    }
  | { type: 'ui'; id: string; source: 'tool' | 'model'; blocks: import('../components/genui/types').GenUiNode[] }
  | { type: 'suggestions'; items: string[] }
  | { type: 'delta'; text: string }
  | { type: 'done'; text: string; provider: string }
  | { type: 'error'; message: string };

export interface AgentToolInfo {
  name: string;
  title_ar: string;
  title_en: string;
  icon: string;
  description: string;
}

export interface AiStatus {
  enabled: boolean;
  has_gemini?: boolean;
  has_workers_ai?: boolean;
  active_provider?: string;
  agent?: boolean;
  vision?: boolean;
  model?: string;
}

export interface AgentRequestPayload {
  message: string;
  lang: 'ar' | 'en';
  mode: AgentMode;
  history: AiChatTurn[];
  attachments: AgentAttachment[];
}

export const aiApi = {
  status: () => apiRequest<AiStatus>('/api/ai/status'),
  chat: (payload: { message: string; lang: 'ar' | 'en'; history: AiChatTurn[]; mode?: AiMode }) =>
    apiRequest<{ reply: string; provider?: string; cited_sources?: string }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMethods: () =>
    apiRequest<{
      methods: Array<{ id: number; slug: string; name_ar: string; name_en: string; description_ar: string }>;
    }>('/api/ai/methods'),
  tools: () => apiRequest<{ tools: AgentToolInfo[] }>('/api/ai/tools'),
  ocr: (payload: { dataUrl: string; mime: string; name: string; kind: 'image' | 'pdf'; lang: 'ar' | 'en' }) =>
    apiRequest<{ text: string; provider: string }>('/api/ai/ocr', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

/** Streams the agent run over SSE and forwards every parsed event. */
export async function streamAgent(
  payload: AgentRequestPayload,
  onEvent: (event: AgentStreamEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch(`${API_BASE}/api/ai/agent`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok || !response.body) {
    let message = 'تعذّر بدء تشغيل الوكيل الذكي';
    try {
      const envelope = (await response.json()) as { error?: { message?: string } };
      message = envelope.error?.message ?? message;
    } catch {
      // keep default message
    }
    throw new Error(message);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';
    for (const chunk of chunks) {
      const dataLine = chunk.split('\n').find((line) => line.startsWith('data:'));
      if (!dataLine) continue;
      const raw = dataLine.slice(5).trim();
      if (!raw) continue;
      try {
        onEvent(JSON.parse(raw) as AgentStreamEvent);
      } catch {
        // ignore malformed frames
      }
    }
  }
}
