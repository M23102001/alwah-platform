import { z } from 'zod';

export const loginSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(3, 'رقم الهاتف أو اسم المستخدم غير صالح')
    .max(50, 'القيمة طويلة جداً'),
  password: z
    .string()
    .min(6, 'كلمة المرور يجب أن لا تقل عن 6 أحرف')
    .max(128, 'كلمة المرور طويلة جداً'),
});

export const registerStudentSchema = z.object({
  name: z.string().trim().min(2, 'الاسم مطلوب').max(100),
  phone: z.string().trim().min(6, 'رقم الهاتف غير صالح').max(20),
  parent_phone: z.string().trim().min(6).max(20).optional(),
  attendance_mode: z.enum(['online', 'offline']).default('offline'),
  age: z.number().int().min(3).max(100).optional(),
  education_stage: z.string().trim().max(80).optional(),
  education_type: z.enum(['azhar', 'general']).optional(),
  country: z.string().trim().max(80).optional(),
  governorate: z.string().trim().max(80).optional(),
  village: z.string().trim().max(80).optional(),
  current_surah: z.number().int().min(1).max(114).default(114),
  password: z
    .string()
    .min(6, 'كلمة المرور يجب أن لا تقل عن 6 أحرف')
    .max(128, 'كلمة المرور طويلة جداً'),
});

export const googleAuthSchema = z.object({
  credential: z.string().min(20, 'رمز التحقق من جوجل غير صالح'),
});
