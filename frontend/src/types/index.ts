export type UserRole = 'admin' | 'teacher' | 'student' | 'parent';
export type AcademyBranch = 'المنشأة الجديدة' | 'تاج العجم';

export type RecitationGrade = 'امتياز' | 'جيد جداً' | 'جيد' | 'مقبول' | 'ضعيف (إعادة)';

export type ExamDifficulty = 'easy' | 'medium' | 'hard';
export type QuestionResult = 'correct' | 'hesitation' | 'wrong';

export interface AuthUser {
  id: number;
  name: string;
  phone: string;
  role: UserRole;
  branch?: AcademyBranch;
  can_collect_fees?: boolean;
  studentId?: number;
  currentSurah?: number;
  placementCompleted?: boolean;
}

export interface SurahMeta {
  number: number;
  name_ar: string;
  ayah_count: number;
}

export interface TeacherStudent {
  id: number;
  user_id: number;
  name: string;
  student_code: string;
  family_code?: string | null;
  phone: string;
  parent_phone: string;
  current_surah: number;
  current_surah_name: string | null;
  latest_lawh_from?: number | null;
  latest_lawh_to?: number | null;
  status: string;
  attendance_mode: 'online' | 'offline';
  branch?: AcademyBranch;
  fee_type?: 'paid' | 'exempt';
  monthly_fee?: number;
  class_id: number | null;
  class_name: string | null;
  age?: number | null;
  education_stage?: string | null;
  education_type?: 'azhar' | 'general' | null;
  country?: string | null;
  governorate?: string | null;
  village?: string | null;
}

export interface DailyRecitation {
  id: number;
  student_id: number;
  teacher_id: number | null;
  teacher_name?: string | null;
  date: string;
  lawh_surah: number;
  lawh_surah_name?: string | null;
  lawh_from: number;
  lawh_to: number;
  lawh_grade: RecitationGrade;
  madi1_surah: number | null;
  madi1_surah_name?: string | null;
  madi1_from: number | null;
  madi1_to: number | null;
  madi1_grade: RecitationGrade | null;
  madi2_surah: number | null;
  madi2_surah_name?: string | null;
  madi2_from: number | null;
  madi2_to: number | null;
  madi2_grade: RecitationGrade | null;
  madi3_surah: number | null;
  madi3_surah_name?: string | null;
  madi3_from: number | null;
  madi3_to: number | null;
  madi3_grade: RecitationGrade | null;
  next_surah?: number | null;
  next_from?: number | null;
  next_to?: number | null;
  next_madi1_surah?: number | null;
  next_madi1_from?: number | null;
  next_madi1_to?: number | null;
  next_madi2_surah?: number | null;
  next_madi2_from?: number | null;
  next_madi2_to?: number | null;
  next_madi3_surah?: number | null;
  next_madi3_from?: number | null;
  next_madi3_to?: number | null;
  next_assignment?: string | null;
  lawh_range_label?: string | null;
  madi1_range_label?: string | null;
  madi2_range_label?: string | null;
  madi3_range_label?: string | null;
  next_lawh_range_label?: string | null;
  next_madi1_range_label?: string | null;
  next_madi2_range_label?: string | null;
  next_madi3_range_label?: string | null;
  errors_json?: string | null;
  notes: string | null;
  created_at: string;
}

export interface PlacementQuestion {
  id: number;
  type: 'next_ayah' | 'which_surah' | 'missing_word';
  surah_number: number;
  surah_name: string;
  prompt: string;
  ayah_text: string;
  options: string[];
  correct_index: number;
}

export interface DailyAttendanceResponse {
  date: string;
  total_students: number;
  present_count: number;
  absent_count: number;
  attendance_rate: number;
  present: Array<{
    student_id: number;
    name: string;
    student_code: string;
    phone: string;
    parent_phone: string;
    attendance_mode: 'online' | 'offline';
    class_name: string | null;
    current_surah_name: string | null;
    lawh_grade: string | null;
    lawh_from: number | null;
    lawh_to: number | null;
    lawh_surah_name: string | null;
    next_assignment: string | null;
  }>;
  absent: Array<{
    student_id: number;
    name: string;
    student_code: string;
    phone: string;
    parent_phone: string;
    attendance_mode: 'online' | 'offline';
    class_name: string | null;
    current_surah_name: string | null;
  }>;
}

export interface ExamQuestion {
  ayah_number: number;
  prompt_text: string;
  full_ayah: string;
  result?: QuestionResult;
}

export interface SurahExamRecord {
  id: number;
  surah_number: number;
  surah_name: string | null;
  difficulty: ExamDifficulty;
  score: number;
  passed: number;
  teacher_name: string | null;
  created_at: string;
}

export interface OnlineSession {
  id: number;
  title: string;
  teacher_id: number | null;
  teacher_name: string | null;
  room_slug: string;
  scheduled_at: string;
  type: 'class' | 'maqraa' | 'lesson';
  is_active: number;
  created_at: string;
  /** Media transport the room is served over; `moq` means the relay holds the media. */
  transport?: 'webrtc' | 'moq' | null;
  moq_room?: string | null;
}

export interface CertificateItem {
  id: number;
  student_id: number;
  student_name: string;
  student_code: string;
  title: string;
  image_r2_key: string;
  issued_at: string;
}

export interface BookItem {
  id: number;
  title: string;
  category: 'تجويد' | 'عقيدة' | 'فقه' | 'متون';
  pdf_r2_key: string;
  external_url?: string | null;
  uploaded_at: string;
}

export interface GradingRules {
  hifz_weight: number;
  tajweed_weight: number;
  tashkeel_weight: number;
  min_excellent: number;
  min_very_good: number;
  min_good: number;
  min_acceptable: number;
}

export interface AdminKpis {
  total_students: number;
  total_classes: number;
  total_staff: number;
  monthly_income: number;
  monthly_expenses: number;
  net_balance: number;
  expected_tuition?: number;
  remaining_tuition?: number;
  paid_students_count?: number;
  exempt_students_count?: number;
}

export interface AdminUserRow {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
  branch?: AcademyBranch;
  is_active: number;
  can_collect_fees?: number;
  created_at: string;
  student_id: number | null;
  student_code: string | null;
  family_code?: string | null;
  class_id: number | null;
  class_name: string | null;
  parent_phone: string | null;
  current_surah: number | null;
  student_status: string | null;
  attendance_mode: 'online' | 'offline' | null;
  fee_type: 'paid' | 'exempt' | null;
  monthly_fee: number | null;
  age?: number | null;
  education_stage?: string | null;
  education_type?: 'azhar' | 'general' | null;
  country?: string | null;
  governorate?: string | null;
  village?: string | null;
}

export interface AdminClassRow {
  id: number;
  name: string;
  teacher_id: number | null;
  teacher_name: string | null;
  schedule: string;
  students_count: number;
  created_at: string;
}

export interface FinanceRecord {
  id: number;
  type: 'income' | 'expense';
  category: string;
  amount: number;
  description: string | null;
  date: string;
  created_by_name: string | null;
  created_at: string;
}

export interface SalaryRecord {
  id: number;
  user_id: number;
  staff_name: string;
  staff_role: UserRole;
  base_salary: number;
  bonuses: number;
  deductions: number;
  month: string;
  paid_status: 'pending' | 'paid';
  paid_at: string | null;
}

export interface StudentRankRow {
  rank: number;
  student_id: number;
  name: string;
  student_code: string;
  attendance_mode: 'online' | 'offline';
  fee_type: 'paid' | 'exempt';
  monthly_fee: number;
  class_name: string | null;
  current_surah_name: string | null;
  recitations_count: number;
  average_score: number;
  exams_passed: number;
  total_points: number;
}
