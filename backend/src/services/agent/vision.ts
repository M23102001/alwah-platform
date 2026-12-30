import type { AgentLang } from './tools';

export interface AgentAttachment {
  id: string;
  name: string;
  mime: string;
  kind: 'image' | 'pdf' | 'text';
  dataUrl?: string;
  text?: string;
  size?: number;
}

export class VisionNotConfiguredError extends Error {
  constructor() {
    super('محرك قراءة الصور والملفات غير مُهيّأ على الخادم');
    this.name = 'VisionNotConfiguredError';
  }
}

const OCR_PROMPT_AR = [
  'أنت محرّك OCR واستخراج بيانات لمنصة أَلْوَاح التعليمية.',
  'استخرج النص الموجود في الصورة حرفياً وبنفس الترتيب (احتفظ بالأسطر والجداول قدر الإمكان).',
  'إن كانت الصورة تحتوي جدول درجات أو أسماء طلاب فاعرضها كقائمة منظمة.',
  'ثم أضف سطراً أخيراً يبدأ بـ "خلاصة:" يصف محتوى الصورة في جملة واحدة.',
  'لا تخترع أي نص غير موجود في الصورة.',
].join('\n');

interface GeminiInlineResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  error?: { message?: string };
}

function splitDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:([^;,]+)[^,]*;base64,(.+)$/s.exec(dataUrl);
  if (!match?.[1] || !match[2]) return null;
  return { mimeType: match[1], data: match[2] };
}

async function geminiExtract(
  apiKey: string,
  mimeType: string,
  base64: string,
  lang: AgentLang
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: OCR_PROMPT_AR }] },
          contents: [
            {
              role: 'user',
              parts: [
                { inline_data: { mime_type: mimeType, data: base64 } },
                {
                  text:
                    lang === 'ar'
                      ? 'استخرج النص من هذا الملف/الصورة.'
                      : 'Extract all text from this file/image, then add a final line starting with "Summary:" describing it briefly.',
                },
              ],
            },
          ],
          generationConfig: { temperature: 0.1, maxOutputTokens: 2048 },
        }),
        signal: controller.signal,
      }
    );
    const data = (await response.json().catch(() => null)) as GeminiInlineResponse | null;
    if (!response.ok) {
      throw new Error(data?.error?.message ?? `vision_failed_${response.status}`);
    }
    return data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim() ?? '';
  } finally {
    clearTimeout(timer);
  }
}

async function workersAiExtract(ai: Ai, base64: string): Promise<string> {
  const runner = ai as unknown as {
    run: (model: string, input: unknown) => Promise<{ description?: string; response?: string } | string>;
  };
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const result = await runner.run('@cf/meta/llama-3.2-11b-vision-instruct', {
    image: Array.from(bytes),
    prompt: OCR_PROMPT_AR,
    max_tokens: 1024,
  });
  if (typeof result === 'string') return result;
  return result?.description ?? result?.response ?? '';
}

export interface AttachmentExtraction {
  text: string;
  provider: 'gemini' | 'workers_ai' | 'inline' | 'browser';
}

export async function extractAttachmentText(
  attachment: AgentAttachment,
  opts: { apiKey?: string; ai?: Ai; lang: AgentLang }
): Promise<AttachmentExtraction> {
  if (attachment.kind === 'text') {
    return { text: (attachment.text ?? '').slice(0, 20_000), provider: 'inline' };
  }

  // Text extracted by the browser (local OCR / PDF reader) takes precedence over server vision.
  const clientText = (attachment.text ?? '').trim();
  if (clientText.length > 0) {
    return { text: clientText.slice(0, 20_000), provider: 'browser' };
  }

  const parsed = attachment.dataUrl ? splitDataUrl(attachment.dataUrl) : null;
  if (!parsed) throw new Error('تعذّر قراءة محتوى الملف');

  if (opts.apiKey) {
    const text = await geminiExtract(opts.apiKey, parsed.mimeType, parsed.data, opts.lang);
    if (!text) throw new Error('لم يتم العثور على نص في الملف');
    return { text, provider: 'gemini' };
  }

  if (attachment.kind === 'image' && opts.ai) {
    const text = await workersAiExtract(opts.ai, parsed.data);
    if (!text) throw new Error('لم يتم العثور على نص في الصورة');
    return { text, provider: 'workers_ai' };
  }

  throw new VisionNotConfiguredError();
}
