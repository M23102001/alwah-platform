import type { Bindings } from '../types/env';

const DEFAULT_ADMIN_WHATSAPP = '201033038203';

export function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) return digits.slice(1);
  if (digits.startsWith('00')) return digits.slice(2);
  // Egyptian mobile numbers like 01033038203 -> 201033038203
  if (digits.startsWith('01') && digits.length === 11) {
    return `20${digits.slice(1)}`;
  }
  return digits;
}

export function buildWaMeUrl(phone: string, message: string): string {
  const normalized = normalizeWhatsAppPhone(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

async function logWhatsAppNotification(
  db: D1Database,
  params: {
    recipientPhone: string;
    message: string;
    kind: string;
    status: 'sent' | 'queued_manual' | 'failed';
    provider: string;
    errorMessage?: string;
  }
) {
  try {
    await db
      .prepare(
        `INSERT INTO whatsapp_notifications (recipient_phone, message, kind, status, provider, error_message)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bind(
        params.recipientPhone,
        params.message,
        params.kind,
        params.status,
        params.provider,
        params.errorMessage ?? null
      )
      .run();
  } catch (err) {
    console.error('Failed to log WhatsApp notification:', err);
  }
}

export async function sendWhatsAppMessage(
  env: Bindings,
  db: D1Database,
  rawPhone: string,
  message: string,
  kind: string
): Promise<{ sent: boolean; provider: string }> {
  const phone = normalizeWhatsAppPhone(rawPhone);
  if (!phone) {
    return { sent: false, provider: 'none' };
  }

  // 1. UltraMsg API
  if (env.ULTRAMSG_INSTANCE_ID && env.ULTRAMSG_TOKEN) {
    try {
      const res = await fetch(
        `https://api.ultramsg.com/${env.ULTRAMSG_INSTANCE_ID}/messages/chat`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: env.ULTRAMSG_TOKEN,
            to: `+${phone}`,
            body: message,
          }),
        }
      );
      if (res.ok) {
        await logWhatsAppNotification(db, {
          recipientPhone: phone,
          message,
          kind,
          status: 'sent',
          provider: 'ultramsg',
        });
        return { sent: true, provider: 'ultramsg' };
      }
      const errText = await res.text();
      await logWhatsAppNotification(db, {
        recipientPhone: phone,
        message,
        kind,
        status: 'failed',
        provider: 'ultramsg',
        errorMessage: errText.slice(0, 300),
      });
      return { sent: false, provider: 'ultramsg' };
    } catch (err) {
      await logWhatsAppNotification(db, {
        recipientPhone: phone,
        message,
        kind,
        status: 'failed',
        provider: 'ultramsg',
        errorMessage: err instanceof Error ? err.message : 'Network error',
      });
      return { sent: false, provider: 'ultramsg' };
    }
  }

  // 2. Meta WhatsApp Cloud API
  if (env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID) {
    try {
      const res = await fetch(
        `https://graph.facebook.com/v20.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.WHATSAPP_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: phone,
            type: 'text',
            text: { body: message },
          }),
        }
      );
      if (res.ok) {
        await logWhatsAppNotification(db, {
          recipientPhone: phone,
          message,
          kind,
          status: 'sent',
          provider: 'meta_cloud_api',
        });
        return { sent: true, provider: 'meta_cloud_api' };
      }
      const errText = await res.text();
      await logWhatsAppNotification(db, {
        recipientPhone: phone,
        message,
        kind,
        status: 'failed',
        provider: 'meta_cloud_api',
        errorMessage: errText.slice(0, 300),
      });
      return { sent: false, provider: 'meta_cloud_api' };
    } catch (err) {
      await logWhatsAppNotification(db, {
        recipientPhone: phone,
        message,
        kind,
        status: 'failed',
        provider: 'meta_cloud_api',
        errorMessage: err instanceof Error ? err.message : 'Network error',
      });
      return { sent: false, provider: 'meta_cloud_api' };
    }
  }

  // 3. Generic WhatsApp Webhook (e.g. Evolution API / custom Baileys / n8n / Make)
  if (env.WHATSAPP_WEBHOOK_URL) {
    try {
      const res = await fetch(env.WHATSAPP_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, message, kind }),
      });
      if (res.ok) {
        await logWhatsAppNotification(db, {
          recipientPhone: phone,
          message,
          kind,
          status: 'sent',
          provider: 'webhook',
        });
        return { sent: true, provider: 'webhook' };
      }
    } catch (err) {
      await logWhatsAppNotification(db, {
        recipientPhone: phone,
        message,
        kind,
        status: 'failed',
        provider: 'webhook',
        errorMessage: err instanceof Error ? err.message : 'Network error',
      });
      return { sent: false, provider: 'webhook' };
    }
  }

  // No automated provider configured yet — record in DB for audit/manual follow-up
  await logWhatsAppNotification(db, {
    recipientPhone: phone,
    message,
    kind,
    status: 'queued_manual',
    provider: 'none',
  });
  return { sent: false, provider: 'none' };
}

export async function notifyStudentRegistration(
  env: Bindings,
  db: D1Database,
  student: {
    name: string;
    phone: string;
    studentCode: string;
    currentSurah: number;
    country?: string;
    governorate?: string;
    educationType?: string;
  }
) {
  const adminPhone = env.ADMIN_WHATSAPP_PHONE || DEFAULT_ADMIN_WHATSAPP;

  const studentMsg = [
    `مرحباً بك في أكاديمية ألواح لتحفيظ القرآن الكريم 🌟`,
    `أهلاً بك يا ${student.name}، تم تسجيل حسابك بنجاح.`,
    `كود الطالب الخاص بك: ${student.studentCode}`,
    `نسأل الله لك التوفيق والثبات في حفظ كتابه الكريم.`,
  ].join('\n');

  const adminMsg = [
    `📢 تسجيل طالب جديد في أكاديمية ألواح`,
    `الاسم: ${student.name}`,
    `الهاتف: ${student.phone}`,
    `كود الطالب: ${student.studentCode}`,
    `السورة الحالية: ${student.currentSurah}`,
    student.educationType ? `التعليم: ${student.educationType === 'azhar' ? 'أزهر' : 'عام'}` : '',
    student.country || student.governorate
      ? `الموقع: ${[student.country, student.governorate].filter(Boolean).join(' - ')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  await Promise.all([
    sendWhatsAppMessage(env, db, student.phone, studentMsg, 'student_welcome'),
    sendWhatsAppMessage(env, db, adminPhone, adminMsg, 'admin_new_student'),
  ]);
}
