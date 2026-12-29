import { z } from 'zod';

export const loginSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(3, 'رقم الهاتف أو اسم المستخدم غير صالح')
    .max(100, 'القيمة طويلة جداً'),
  password: z
    .string()
    .min(6, 'كلمة المرور يجب أن لا تقل عن 6 أحرف')
    .max(128, 'كلمة المرور طويلة جداً'),
});

export const registerStudentSchema = z.object({
  name: z.string().trim().min(2, 'الاسم مطلوب').max(100),
  phone: z.string().trim().min(6, 'رقم الهاتف غير صالح').max(20),
  email: z.string().trim().email('البريد الإلكتروني غير صالح').optional().or(z.literal('')),
  parent_phone: z.string().trim().min(6).max(20).optional(),
  attendance_mode: z.enum(['online', 'offline']).default('offline'),
  branch: z.enum(['المنشأة الجديدة', 'تاج العجم']).default('المنشأة الجديدة'),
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

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(3, 'أدخل رقم الهاتف أو كود الطالب أو البريد الإلكتروني').max(100),
});

export const resetPasswordSchema = z.object({
  identifier: z.string().trim().min(3).max(100),
  otp_code: z.string().trim().length(6, 'رمز الاستعادة يجب أن يتكون من 6 أرقام'),
  new_password: z
    .string()
    .min(6, 'كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف')
    .max(128, 'كلمة المرور طويلة جداً'),
});
