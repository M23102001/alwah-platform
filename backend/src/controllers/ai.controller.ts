import { z } from 'zod';
import { askAlwahAssistant } from '../services/ai.service';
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
