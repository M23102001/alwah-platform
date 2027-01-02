import { z } from 'zod';
import { askAlwahAssistant } from '../services/ai.service';
import { runAgent, type AgentEvent } from '../services/agent/engine';
import { AGENT_TOOLS } from '../services/agent/tools';
import { extractAttachmentText, type AgentAttachment } from '../services/agent/vision';
import type { AppContext } from '../types/env';
import { AppError, ok } from '../utils/response';

const chatSchema = z.object({
  message: z.string().trim().min(1, 'الرسالة مطلوبة').max(2000),
  lang: z.enum(['ar', 'en']).default('ar'),
  mode: z.enum(['qa', 'coach', 'tafsir', 'mutashabihat', 'kids']).default('qa'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        text: z.string().max(4000),
      })
    )
    .max(20)
    .default([]),
});

export async function aiStatusController(c: AppContext) {
  const hasGemini = Boolean(c.env.GEMINI_API_KEY);
  const hasWorkersAi = Boolean(c.env.AI);
  const activeProvider = hasGemini ? 'gemini' : hasWorkersAi ? 'workers_ai' : 'knowledge_base';
  return ok(c, {
    enabled: hasGemini || hasWorkersAi,
    has_gemini: hasGemini,
    has_workers_ai: hasWorkersAi,
    active_provider: activeProvider,
    agent: true,
    vision: hasGemini || hasWorkersAi,
    model: hasGemini ? 'gemini-2.5-flash' : hasWorkersAi ? 'llama-3.3-70b' : 'alwah-data-agent',
  });
}

export async function aiChatController(c: AppContext) {
  const apiKey = c.env.GEMINI_API_KEY ?? '';

  const body = await c.req.json().catch(() => null);
  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات المحادثة غير صالحة', 400, 'VALIDATION_ERROR');
  }

  const user = c.get('user');
  const result = await askAlwahAssistant(
    c.env.DB,
    apiKey,
    user,
    parsed.data.message,
    parsed.data.history,
    parsed.data.lang,
    parsed.data.mode,
    c.env.AI
  );

  return ok(c, {
    reply: result.reply,
    provider: result.provider,
    cited_sources: result.citedSources,
  });
}


const attachmentSchema = z.object({
  id: z.string().max(64),
  name: z.string().max(240),
  mime: z.string().max(120),
  kind: z.enum(['image', 'pdf', 'text']),
  dataUrl: z.string().max(9_000_000).optional(),
  text: z.string().max(200_000).optional(),
  size: z.number().optional(),
});

const agentSchema = z.object({
  message: z.string().trim().min(1, 'الرسالة مطلوبة').max(6000),
  lang: z.enum(['ar', 'en']).default('ar'),
  mode: z.enum(['qa', 'coach', 'tafsir', 'mutashabihat', 'kids', 'analyst']).default('qa'),
  history: z
    .array(z.object({ role: z.enum(['user', 'model']), text: z.string().max(8000) }))
    .max(20)
    .default([]),
  attachments: z.array(attachmentSchema).max(4).default([]),
});

export async function aiAgentController(c: AppContext) {
  const body = await c.req.json().catch(() => null);
  const parsed = agentSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات المحادثة غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }

  const user = c.get('user');
  const payload = parsed.data;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const emit = (event: AgentEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          closed = true;
        }
      };
      try {
        await runAgent({
          db: c.env.DB,
          user,
          lang: payload.lang,
          mode: payload.mode,
          message: payload.message,
          history: payload.history,
          attachments: payload.attachments as AgentAttachment[],
          geminiApiKey: c.env.GEMINI_API_KEY,
          workersAi: c.env.AI,
          aiEnv: { DB: c.env.DB, AI_SECRET_KEY: c.env.AI_SECRET_KEY, JWT_SECRET: c.env.JWT_SECRET },
          emit,
        });
      } catch (err) {
        emit({ type: 'error', message: err instanceof Error ? err.message : 'تعذّر تنفيذ العملية' });
      } finally {
        closed = true;
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

const ocrSchema = z.object({
  dataUrl: z.string().min(20).max(9_000_000),
  mime: z.string().max(120).default('image/jpeg'),
  name: z.string().max(240).default('image'),
  kind: z.enum(['image', 'pdf']).default('image'),
  lang: z.enum(['ar', 'en']).default('ar'),
});

export async function aiOcrController(c: AppContext) {
  if (!c.env.GEMINI_API_KEY && !c.env.AI) {
    throw new AppError('محرك قراءة الصور غير مُهيّأ على الخادم (GEMINI_API_KEY مطلوب)', 503, 'VISION_NOT_CONFIGURED');
  }
  const body = await c.req.json().catch(() => null);
  const parsed = ocrSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات الملف غير صالحة', 400, 'VALIDATION_ERROR', parsed.error.flatten());
  }
  const result = await extractAttachmentText(
    {
      id: 'ocr',
      name: parsed.data.name,
      mime: parsed.data.mime,
      kind: parsed.data.kind,
      dataUrl: parsed.data.dataUrl,
    },
    { apiKey: c.env.GEMINI_API_KEY, ai: c.env.AI, lang: parsed.data.lang }
  );
  return ok(c, { text: result.text, provider: result.provider });
}

export async function aiToolsController(c: AppContext) {
  return ok(c, {
    tools: AGENT_TOOLS.map((tool) => ({
      name: tool.name,
      title_ar: tool.titleAr,
      title_en: tool.titleEn,
      icon: tool.icon,
      description: tool.description,
    })),
  });
}
