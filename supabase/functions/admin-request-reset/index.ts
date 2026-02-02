import { toNetlifyEvent, fromNetlifyResult } from '../_shared/adapter.ts';
import { json, noContent } from '../_shared/response.ts';
import { query } from '../_shared/db.ts';
import { normalizeEmail } from '../_shared/adminPassword.ts';
import { base64UrlEncode, randomBytes, sha256Base64Url } from '../_shared/crypto.ts';

function parseJsonBody(event: { body?: string }) {
  try {
    if (!event?.body) return null;
    return JSON.parse(event.body);
  } catch (_) {
    return null;
  }
}

async function sendViaResend({ to, from, subject, html }: { to: string; from: string; subject: string; html: string }) {
  const key = String(Deno.env.get('RESEND_API_KEY') || '').trim();
  if (!key) return { ok: false, error: 'email_not_configured' };
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ from, to, subject, html })
  });
  if (!res.ok) {
    const txt = await res.text();
    return { ok: false, error: `resend_${res.status}`, detail: txt.slice(0, 200) };
  }
  return { ok: true };
}

async function handler(event: Awaited<ReturnType<typeof toNetlifyEvent>>) {
  if (event.httpMethod === 'OPTIONS') return noContent(200);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' });

  const body = parseJsonBody(event) || {};
  const email = normalizeEmail(body.email);
  if (!email) return json(400, { error: 'missing_email' });

  const userRes = await query(
    `SELECT id, email, disabled FROM public.onetv_admin_users WHERE email = $1 LIMIT 1`,
    [email]
  );
  const user = userRes.rows && (userRes.rows[0] as Record<string, unknown>);
  if (!user || user.disabled) return json(200, { ok: true });

  const token = base64UrlEncode(randomBytes(32));
  const tokenHash = await sha256Base64Url(token);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 30).toISOString();

  await query(
    `INSERT INTO public.onetv_admin_password_resets (user_id, token_hash, created_at, expires_at, used_at)
     VALUES ($1, $2, now(), $3, null)`,
    [user.id, tokenHash, expiresAt]
  );

  const baseUrl = String(Deno.env.get('ONETV_PUBLIC_BASE_URL') || 'https://onetv.media').replace(/\/+$/, '');
  const resetUrl = `${baseUrl}/_/control/reset.html?token=${encodeURIComponent(token)}`;

  const from = String(Deno.env.get('ONETV_ADMIN_FROM_EMAIL') || '').trim();
  if (!from) return json(200, { ok: true, email: 'not_configured' });

  const html = `
    <div style="font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial; line-height:1.4">
      <h2 style="margin:0 0 10px">Reset your OneTV Control password</h2>
      <p style="margin:0 0 14px">Click the button below to set a new password. This link expires in 30 minutes.</p>
      <p style="margin:0 0 18px">
        <a href="${resetUrl}" style="display:inline-block;padding:10px 14px;border-radius:10px;background:#111827;color:#fff;text-decoration:none">Reset password</a>
      </p>
      <p style="margin:0;color:#6b7280;font-size:12px">If you didn’t request this, you can ignore this email.</p>
    </div>
  `;

  const sent = await sendViaResend({
    to: email,
    from,
    subject: 'Reset your OneTV Control password',
    html
  });

  return json(200, { ok: true, sent: sent.ok });
}

Deno.serve(async (req) => fromNetlifyResult(await handler(await toNetlifyEvent(req))));
