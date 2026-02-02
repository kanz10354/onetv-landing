import { json, noContent } from './response.ts';
import { query } from './db.ts';
import { sha256Base64Url } from './crypto.ts';

export const ADMIN_SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet'
};

export const COOKIE_NAME = '__Host-onetv_control';
export const LOGIN_PATH = '_/control/login.html';

function parseCookieHeader(raw: unknown) {
  const out: Record<string, string> = {};
  const s = String(raw || '').trim();
  if (!s) return out;
  for (const part of s.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function wantsJson(event: { headers?: Record<string, string> }) {
  const h = event?.headers || {};
  const accept = String(h.accept || h.Accept || '').toLowerCase();
  return accept.includes('application/json');
}

function unauthorizedResponse(event: { headers?: Record<string, string> }) {
  if (wantsJson(event)) {
    return json(401, { error: 'unauthorized', login: `/${LOGIN_PATH}` }, ADMIN_SECURITY_HEADERS);
  }
  return {
    statusCode: 302,
    headers: { ...ADMIN_SECURITY_HEADERS, Location: `/${LOGIN_PATH}` },
    body: ''
  };
}

export async function requireAdminSessionDb(event: { httpMethod: string; headers?: Record<string, string> }) {
  if (event.httpMethod === 'OPTIONS') return { ok: false, response: noContent(200, ADMIN_SECURITY_HEADERS) };

  const cookies = parseCookieHeader(event?.headers?.cookie || event?.headers?.Cookie);
  const token = String(cookies[COOKIE_NAME] || '').trim();
  if (!token) return { ok: false, response: unauthorizedResponse(event) };

  const tokenHash = await sha256Base64Url(token);
  const res = await query(
    `SELECT s.id, s.user_id, s.expires_at, s.revoked_at, u.email, u.disabled
     FROM public.onetv_admin_sessions s
     JOIN public.onetv_admin_users u ON u.id = s.user_id
     WHERE s.session_token_hash = $1
     LIMIT 1`,
    [tokenHash]
  );
  const row = res.rows && res.rows[0] as Record<string, unknown> | undefined;
  if (!row) return { ok: false, response: unauthorizedResponse(event) };
  if (row.disabled) return { ok: false, response: unauthorizedResponse(event) };
  if (row.revoked_at) return { ok: false, response: unauthorizedResponse(event) };
  if (row.expires_at && new Date(String(row.expires_at)).getTime() <= Date.now()) {
    return { ok: false, response: unauthorizedResponse(event) };
  }

  return { ok: true, headers: ADMIN_SECURITY_HEADERS, session: row, token };
}

export function clearCookieHeader() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}
