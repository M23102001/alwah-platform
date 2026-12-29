import { z } from 'zod';
import { dateSchema, gradeSchema } from './common';

const optionalMadiSlot = {
  surah: z.number().int().min(1).max(114).nullable().optional(),
  from: z.number().int().min(1).nullable().optional(),
  to: z.number().int().min(1).nullable().optional(),
  grade: gradeSchema.nullable().optional(),
};

export const createRecitationSchema = z.object({
  student_id: z.number().int().positive('الطالب مطلوب'),
  date: dateSchema,
  lawh_surah: z.number().int().min(1).max(114).nullable().optional(),
  lawh_from: z.number().int().min(1).nullable().optional(),
  lawh_to: z.number().int().min(1).nullable().optional(),
  lawh_grade: gradeSchema.nullable().optional(),

  madi1_surah: optionalMadiSlot.surah,
  madi1_from: optionalMadiSlot.from,
  madi1_to: optionalMadiSlot.to,
  madi1_grade: optionalMadiSlot.grade,

  madi2_surah: optionalMadiSlot.surah,
  madi2_from: optionalMadiSlot.from,
  madi2_to: optionalMadiSlot.to,
  madi2_grade: optionalMadiSlot.grade,

  madi3_surah: optionalMadiSlot.surah,
  madi3_from: optionalMadiSlot.from,
  madi3_to: optionalMadiSlot.to,
  madi3_grade: optionalMadiSlot.grade,

  next_surah: z.number().int().min(1).max(114).nullable().optional(),
  next_from: z.number().int().min(1).nullable().optional(),
  next_to: z.number().int().min(1).nullable().optional(),
  next_madi1_surah: optionalMadiSlot.surah,
  next_madi1_from: optionalMadiSlot.from,
  next_madi1_to: optionalMadiSlot.to,
  next_madi2_surah: optionalMadiSlot.surah,
  next_madi2_from: optionalMadiSlot.from,
  next_madi2_to: optionalMadiSlot.to,
  next_madi3_surah: optionalMadiSlot.surah,
  next_madi3_from: optionalMadiSlot.from,
  next_madi3_to: optionalMadiSlot.to,
  next_assignment: z.string().trim().max(300).optional(),
  lawh_range_label: z.string().trim().max(200).nullable().optional(),
  madi1_range_label: z.string().trim().max(200).nullable().optional(),
  madi2_range_label: z.string().trim().max(200).nullable().optional(),
  madi3_range_label: z.string().trim().max(200).nullable().optional(),
  next_lawh_range_label: z.string().trim().max(200).nullable().optional(),
  next_madi1_range_label: z.string().trim().max(200).nullable().optional(),
  next_madi2_range_label: z.string().trim().max(200).nullable().optional(),
  next_madi3_range_label: z.string().trim().max(200).nullable().optional(),
  errors_json: z.string().max(4000).nullable().optional(),
  notes: z.string().trim().max(500).optional(),
});

export const saveRecitationSlotSchema = z.object({
  student_id: z.number().int().positive('الطالب مطلوب'),
  date: dateSchema,
  slot: z.enum(['lawh', 'madi1', 'madi2', 'madi3', 'next', 'notes']),
  surah: z.number().int().min(1).max(114).nullable().optional(),
  from: z.number().int().min(1).nullable().optional(),
  to: z.number().int().min(1).nullable().optional(),
  grade: gradeSchema.nullable().optional(),
  next_surah: z.number().int().min(1).max(114).nullable().optional(),
  next_from: z.number().int().min(1).nullable().optional(),
  next_to: z.number().int().min(1).nullable().optional(),
  next_madi1_surah: optionalMadiSlot.surah,
  next_madi1_from: optionalMadiSlot.from,
  next_madi1_to: optionalMadiSlot.to,
  next_madi2_surah: optionalMadiSlot.surah,
  next_madi2_from: optionalMadiSlot.from,
  next_madi2_to: optionalMadiSlot.to,
  next_madi3_surah: optionalMadiSlot.surah,
  next_madi3_from: optionalMadiSlot.from,
  next_madi3_to: optionalMadiSlot.to,
  next_assignment: z.string().trim().max(300).optional(),
  range_label: z.string().trim().max(200).nullable().optional(),
  next_lawh_range_label: z.string().trim().max(200).nullable().optional(),
  next_madi1_range_label: z.string().trim().max(200).nullable().optional(),
  next_madi2_range_label: z.string().trim().max(200).nullable().optional(),
  next_madi3_range_label: z.string().trim().max(200).nullable().optional(),
  slot_errors: z
    .object({
      hifz: z.number().int().min(0).max(500),
      tashkeel: z.number().int().min(0).max(500),
      tajweed: z.number().int().min(0).max(500),
      score_pct: z.number().min(0).max(100),
    })
    .optional(),
  notes: z.string().trim().max(500).optional(),
});

export const updateStudentByTeacherSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(20).optional(),
  parent_phone: z.string().trim().max(20).optional(),
  class_id: z.number().int().positive().nullable().optional(),
  family_code: z.string().trim().max(30).nullable().optional(),
  branch: z.enum(['المنشأة الجديدة', 'تاج العجم']).optional(),
  current_surah: z.number().int().min(1).max(114).optional(),
  attendance_mode: z.enum(['online', 'offline']).optional(),
  fee_type: z.enum(['paid', 'exempt']).optional(),
  monthly_fee: z.number().nonnegative().optional(),
  age: z.number().int().min(3).max(100).nullable().optional(),
  education_stage: z.string().trim().max(80).nullable().optional(),
  education_type: z.enum(['azhar', 'general']).nullable().optional(),
  country: z.string().trim().max(80).nullable().optional(),
  governorate: z.string().trim().max(80).nullable().optional(),
  village: z.string().trim().max(80).nullable().optional(),
});

export const generateExamSchema = z.object({
  student_id: z.number().int().positive(),
  surah_number: z.number().int().min(1).max(114),
  difficulty: z.enum(['easy', 'medium', 'hard']),
});

export const submitExamSchema = z.object({
  student_id: z.number().int().positive(),
  surah_number: z.number().int().min(1).max(114),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  questions: z
    .array(
      z.object({
        ayah_number: z.number().int().min(1),
        prompt_text: z.string().min(1),
        full_ayah: z.string().min(1),
        result: z.enum(['correct', 'hesitation', 'wrong']),
      })
    )
    .min(1),
});

export const createSessionSchema = z.object({
  title: z.string().trim().min(2, 'عنوان الجلسة مطلوب').max(120),
  scheduled_at: z.string().trim().min(4, 'الموعد مطلوب'),
  type: z.enum(['class', 'maqraa', 'lesson']),
});
