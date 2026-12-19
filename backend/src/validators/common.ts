import { z } from 'zod';

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive('المعرف غير صالح'),
});

export const gradeSchema = z.enum(['امتياز', 'جيد جداً', 'جيد', 'مقبول', 'ضعيف (إعادة)']);

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'صيغة التاريخ يجب أن تكون YYYY-MM-DD');

export const monthSchema = z.string().regex(/^\d{4}-\d{2}$/, 'صيغة الشهر يجب أن تكون YYYY-MM');
