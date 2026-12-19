import type { Context } from 'hono';

export type UserRole = 'admin' | 'teacher' | 'student';

export interface AuthUser {
  id: number;
  name: string;
  phone: string | null;
  email?: string | null;
  role: UserRole;
  studentId?: number;
  currentSurah?: number;
  placementCompleted?: boolean;
}

export interface Bindings {
  DB: D1Database;
  R2?: R2Bucket;
  JWT_SECRET: string;
  GEMINI_API_KEY?: string;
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
}

export interface Variables {
  user: AuthUser;
}

export type AppContext = Context<{ Bindings: Bindings; Variables: Variables }>;
