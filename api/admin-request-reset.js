const crypto = require('crypto');
const { json, noContent } = require('./_lib/response');
const { query } = require('./_lib/db');
const { normalizeEmail } = require('./_lib/adminPassword');

function parseJsonBody(event) {
  try {
    if (!event?.body) return null;
    return JSON.parse(event.body);
  } catch (_) {
    return null;
  }
}

function sha256Base64Url(input) {
  return crypto.createHash('sha256').update(String(input || ''), 'utf8').digest('base64url');
}

async function sendViaResend({ to, from, subject, html }) {
  const key = String(process.env.RESEND_API_KEY || '').trim();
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

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return noContent(200);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' });

  const body = parseJsonBody(event) || {};
  const email = normalizeEmail(body.email);
  if (!email) return json(400, { error: 'missing_email' });

  // Always respond OK (avoid account enumeration)
  const userRes = await query(
    `SELECT id, email, disabled FROM public.onetv_admin_users WHERE email = $1 LIMIT 1`,
    [email]
  );
  const user = userRes.rows && userRes.rows[0];
  if (!user || user.disabled) return json(200, { ok: true });

  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = sha256Base64Url(token);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 30).toISOString(); // 30m

  await query(
    `INSERT INTO public.onetv_admin_password_resets (user_id, token_hash, created_at, expires_at, used_at)
     VALUES ($1, $2, now(), $3, null)`,
    [user.id, tokenHash, expiresAt]
  );

  const baseUrl = String(process.env.ONETV_PUBLIC_BASE_URL || 'https://onetv.media').replace(/\/+$/, '');
  const resetUrl = `${baseUrl}/_/control/reset.html?token=${encodeURIComponent(token)}`;

  const from = String(process.env.ONETV_ADMIN_FROM_EMAIL || '').trim();
  if (!from) {
    // If email isn't configured, still return ok (operator will configure email next).
    return json(200, { ok: true, email: 'not_configured' });
  }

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

  // Still return ok to client
  return json(200, { ok: true, sent: sent.ok });
};

