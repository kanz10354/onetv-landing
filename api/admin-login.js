const crypto = require('crypto');
const { json, noContent } = require('./_lib/response');
const { query } = require('./_lib/db');
const { normalizeEmail, verifyPassword } = require('./_lib/adminPassword');
const { COOKIE_NAME, sha256Base64Url } = require('./_lib/adminAuthDb');

function parseJsonBody(event) {
  try {
    if (!event?.body) return null;
    return JSON.parse(event.body);
  } catch (_) {
    return null;
  }
}

function setCookieHeader(value) {
  // __Host- prefix requires: Secure + Path=/ and no Domain attribute
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${60 * 60 * 12}`;
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return noContent(200);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' });

  const body = parseJsonBody(event) || {};
  const email = normalizeEmail(body.email);
  const password = String(body.password || '');
  if (!email) return json(400, { error: 'missing_email' });
  if (!password) return json(400, { error: 'missing_password' });

  const userRes = await query(
    `SELECT id, email, password_salt, password_hash, disabled
     FROM public.onetv_admin_users
     WHERE email = $1
     LIMIT 1`,
    [email]
  );
  const user = userRes.rows && userRes.rows[0];
  if (!user || user.disabled) return json(401, { error: 'unauthorized' });

  const ok = verifyPassword(password, user.password_salt, user.password_hash);
  if (!ok) return json(401, { error: 'unauthorized' });

  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = sha256Base64Url(token);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 12).toISOString();
  const ua = String(event?.headers?.['user-agent'] || event?.headers?.['User-Agent'] || '').slice(0, 300);

  await query(
    `INSERT INTO public.onetv_admin_sessions (user_id, created_at, expires_at, revoked_at, user_agent, session_token_hash)
     VALUES ($1, now(), $2, null, $3, $4)`,
    [user.id, expiresAt, ua || null, tokenHash]
  );
  return json(
    200,
    { ok: true },
    {
      'Set-Cookie': setCookieHeader(token),
      'Cache-Control': 'no-store'
    }
  );
};

