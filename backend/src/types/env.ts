import type { Context } from 'hono';

export type UserRole = 'admin' | 'teacher' | 'student' | 'parent';
export type AcademyBranch = 'المنشأة الجديدة' | 'تاج العجم';

export interface AuthUser {
  id: number;
  name: string;
  phone: string | null;
  email?: string | null;
  role: UserRole;
  branch?: AcademyBranch;
  can_collect_fees?: boolean;
  studentId?: number;
  currentSurah?: number;
  placementCompleted?: boolean;
}

export interface Bindings {
  DB: D1Database;
  AI?: Ai;
  R2?: R2Bucket;
  ROOM_HUB?: DurableObjectNamespace;
  JWT_SECRET: string;
  GEMINI_API_KEY?: string;
  AI_SECRET_KEY?: string;
  AI_ALLOW_PRIVATE_URLS?: string;
  GOOGLE_CLIENT_ID?: string;
  ALLOWED_ORIGINS?: string;
  ENVIRONMENT?: string;
  WHATSAPP_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  ULTRAMSG_INSTANCE_ID?: string;
  ULTRAMSG_TOKEN?: string;
  WHATSAPP_WEBHOOK_URL?: string;
  ADMIN_WHATSAPP_PHONE?: string;
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_UPLOAD_PRESET?: string;
  GOFILE_API_TOKEN?: string;
  CF_CALLS_APP_ID?: string;
  CF_CALLS_APP_SECRET?: string;
  TURN_KEY_ID?: string;
  TURN_KEY_API_TOKEN?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}

export interface Variables {
  user: AuthUser;
}

export type AppContext = Context<{ Bindings: Bindings; Variables: Variables }>;
