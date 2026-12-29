import { z } from 'zod';
import { dateSchema, monthSchema } from './common';

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'الاسم مطلوب').max(100),
  phone: z.string().trim().max(20).optional().or(z.literal('')),
  password: z.string().min(6, 'كلمة المرور لا تقل عن 6 أحرف').max(128).optional().or(z.literal('')),
  role: z.enum(['admin', 'teacher', 'student']),
  branch: z.enum(['المنشأة الجديدة', 'تاج العجم']).optional(),
  // Optional student fields when role === 'student'
  class_id: z.number().int().positive().nullable().optional(),
  student_code: z.string().trim().min(2).max(30).optional(),
  family_code: z.string().trim().max(30).nullable().optional(),
  parent_phone: z.string().trim().max(20).optional().or(z.literal('')),
  current_surah: z.number().int().min(1).max(114).optional(),
  attendance_mode: z.enum(['online', 'offline']).optional(),
  fee_type: z.enum(['paid', 'exempt']).optional(),
  monthly_fee: z.number().nonnegative().optional(),
  education_stage: z.string().trim().max(80).nullable().optional(),
});

export const bulkStudentsSchema = z.object({
  names: z.array(z.string().trim().min(2).max(100)).min(1, 'أدخل اسماً واحداً على الأقل').max(100),
  class_id: z.number().int().positive().nullable().optional(),
  attendance_mode: z.enum(['online', 'offline']).default('offline'),
  branch: z.enum(['المنشأة الجديدة', 'تاج العجم']).optional(),
  fee_type: z.enum(['paid', 'exempt']).default('paid'),
  monthly_fee: z.number().nonnegative().optional(),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(20).optional(),
  password: z.string().min(6).max(128).optional(),
  is_active: z.boolean().optional(),
  can_collect_fees: z.boolean().optional(),
  class_id: z.number().int().positive().nullable().optional(),
  family_code: z.string().trim().max(30).nullable().optional(),
  parent_phone: z.string().trim().max(20).optional(),
  current_surah: z.number().int().min(1).max(114).optional(),
  status: z.enum(['active', 'inactive', 'graduated']).optional(),
  attendance_mode: z.enum(['online', 'offline']).optional(),
  branch: z.enum(['المنشأة الجديدة', 'تاج العجم']).optional(),
  fee_type: z.enum(['paid', 'exempt']).optional(),
  monthly_fee: z.number().nonnegative().optional(),
  age: z.number().int().min(3).max(100).nullable().optional(),
  education_stage: z.string().trim().max(80).nullable().optional(),
  education_type: z.enum(['azhar', 'general']).nullable().optional(),
  country: z.string().trim().max(80).nullable().optional(),
  governorate: z.string().trim().max(80).nullable().optional(),
  village: z.string().trim().max(80).nullable().optional(),
});

export const createClassSchema = z.object({
  name: z.string().trim().min(2, 'اسم الحلقة مطلوب').max(100),
  teacher_id: z.number().int().positive().nullable().optional(),
  schedule: z.string().trim().min(2, 'الموعد مطلوب').max(150),
});

export const updateClassSchema = createClassSchema.partial();

export const createFinanceSchema = z.object({
  type: z.enum(['income', 'expense']),
  category: z.string().trim().min(2, 'التصنيف مطلوب').max(60),
  amount: z.number().positive('المبلغ يجب أن يكون أكبر من صفر'),
  description: z.string().trim().max(250).optional(),
  date: dateSchema,
  branch: z.enum(['المنشأة الجديدة', 'تاج العجم']).optional(),
});

export const createSalarySchema = z.object({
  user_id: z.number().int().positive('الموظف مطلوب'),
  base_salary: z.number().nonnegative(),
  bonuses: z.number().nonnegative().default(0),
  deductions: z.number().nonnegative().default(0),
  month: monthSchema,
  paid_status: z.enum(['pending', 'paid']).default('pending'),
});

export const updateSalaryStatusSchema = z.object({
  paid_status: z.enum(['pending', 'paid']),
  bonuses: z.number().nonnegative().optional(),
  deductions: z.number().nonnegative().optional(),
});

export const bookCategorySchema = z.enum(['تجويد', 'عقيدة', 'فقه', 'متون']);
