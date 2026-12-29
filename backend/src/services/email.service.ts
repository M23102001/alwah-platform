import type { Bindings } from '../types/env';

export interface EmailNotificationPayload {
  to: string;
  subject: string;
  html: string;
}

/**
 * Send a transactional email from Cloudflare Workers using Resend API
 * when RESEND_API_KEY is configured. Never throws so message delivery stays fast.
 */
export async function sendEmailNotification(
  env: Bindings,
  payload: EmailNotificationPayload
): Promise<boolean> {
  const apiKey = env.RESEND_API_KEY?.trim();
  const to = payload.to.trim();
  if (!apiKey || !to) return false;

  const from = env.EMAIL_FROM?.trim() || 'أكاديمية ألواح <onboarding@resend.dev>';
  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: payload.subject,
        html: payload.html,
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export function buildMessageEmailHtml(params: {
  recipientName: string;
  senderName: string;
  senderRoleLabel: string;
  messageBody: string;
}): string {
  const escapeHtml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  return `
    <div dir="rtl" style="font-family: 'Cairo', Tahoma, Arial, sans-serif; background:#f8fafc; padding:24px; color:#0f172a;">
      <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:16px; overflow:hidden;">
        <div style="background:linear-gradient(135deg,#064e3b,#065f46); padding:20px 24px; color:#ffffff;">
          <h2 style="margin:0; font-size:18px;">أكاديمية ألواح — إشعار رسالة جديدة</h2>
        </div>
        <div style="padding:24px; line-height:1.8;">
          <p style="margin:0 0 12px;">السلام عليكم ورحمة الله وبركاته <strong>${escapeHtml(params.recipientName)}</strong>،</p>
          <p style="margin:0 0 16px;">وصلتك رسالة جديدة من <strong>${escapeHtml(params.senderName)}</strong> (${escapeHtml(params.senderRoleLabel)}):</p>
          <div style="background:#f1f5f9; border-right:4px solid #059669; padding:14px 16px; border-radius:8px; margin-bottom:20px; white-space:pre-wrap;">
            ${escapeHtml(params.messageBody)}
          </div>
          <p style="margin:0; font-size:13px; color:#64748b;">يمكنك الرد مباشرة من صندوق الرسائل داخل منصة ألواح.</p>
        </div>
      </div>
    </div>
  `;
}
