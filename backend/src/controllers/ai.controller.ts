import { z } from 'zod';
import { askAlwahAssistant } from '../services/ai.service';
import type { AppContext } from '../types/env';
import { AppError, ok } from '../utils/response';

const chatSchema = z.object({
  message: z.string().trim().min(1, 'الرسالة مطلوبة').max(2000),
  lang: z.enum(['ar', 'en']).default('ar'),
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
  return ok(c, { enabled: Boolean(c.env.GEMINI_API_KEY) });
}

export async function aiChatController(c: AppContext) {
  const apiKey = c.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new AppError(
      'مفتاح الذكاء الاصطناعي GEMINI_API_KEY غير مضبوط بعد على الخادم',
      503,
      'AI_NOT_CONFIGURED'
    );
  }

  const body = await c.req.json();
  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) {
    throw new AppError('بيانات المحادثة غير صالحة', 400, 'VALIDATION_ERROR');
  }

  const user = c.get('user');
  const reply = await askAlwahAssistant(
    c.env.DB,
    apiKey,
    user,
    parsed.data.message,
    parsed.data.history,
    parsed.data.lang
  );

  return ok(c, { reply });
}
