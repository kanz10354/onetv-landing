const crypto = require('crypto');
const { json, noContent } = require('./response');
const { query } = require('./db');

const ADMIN_SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet'
};

const COOKIE_NAME = '__Host-onetv_control';
const LOGIN_PATH = '/_/control/login.html';

function parseCookieHeader(raw) {
  const out = {};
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

function wantsJson(event) {
  const h = event?.headers || {};
  const accept = String(h.accept || h.Accept || '').toLowerCase();
  return accept.includes('application/json');
}

function unauthorizedResponse(event) {
  if (wantsJson(event)) {
    return json(401, { error: 'unauthorized', login: LOGIN_PATH }, ADMIN_SECURITY_HEADERS);
  }
  return {
    statusCode: 302,
    headers: { ...ADMIN_SECURITY_HEADERS, Location: LOGIN_PATH },
    body: ''
  };
}

function sha256Base64Url(input) {
  return crypto.createHash('sha256').update(String(input || ''), 'utf8').digest('base64url');
}

async function requireAdminSessionDb(event) {
  if (event.httpMethod === 'OPTIONS') return { ok: false, response: noContent(200, ADMIN_SECURITY_HEADERS) };

  const cookies = parseCookieHeader(event?.headers?.cookie || event?.headers?.Cookie);
  const token = String(cookies[COOKIE_NAME] || '').trim();
  // #region agent log
  fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'adminAuthDb.js:52',message:'Session validation started',data:{hasCookie:!!token,tokenPrefix:token.slice(0,8)},timestamp:Date.now(),sessionId:'debug-session',runId:'auth-test',hypothesisId:'C2'})}).catch(()=>{});
  // #endregion
  if (!token) return { ok: false, response: unauthorizedResponse(event) };

  const tokenHash = sha256Base64Url(token);
  const res = await query(
    `SELECT s.id, s.user_id, s.expires_at, s.revoked_at, u.email, u.disabled
     FROM public.onetv_admin_sessions s
     JOIN public.onetv_admin_users u ON u.id = s.user_id
     WHERE s.session_token_hash = $1
     LIMIT 1`,
    [tokenHash]
  );
  const row = res.rows && res.rows[0];
  // #region agent log
  fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'adminAuthDb.js:65',message:'DB session lookup',data:{found:!!row,revoked:row?.revoked_at,disabled:row?.disabled,expired:row?.expires_at&&new Date(row.expires_at).getTime()<=Date.now()},timestamp:Date.now(),sessionId:'debug-session',runId:'auth-test',hypothesisId:'C2'})}).catch(()=>{});
  // #endregion
  if (!row) return { ok: false, response: unauthorizedResponse(event) };
  if (row.disabled) return { ok: false, response: unauthorizedResponse(event) };
  if (row.revoked_at) return { ok: false, response: unauthorizedResponse(event) };
  if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) return { ok: false, response: unauthorizedResponse(event) };

  return { ok: true, headers: ADMIN_SECURITY_HEADERS, session: row, token };
}

function clearCookieHeader() {
  // Clear cookie across entire site
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

exports.ADMIN_SECURITY_HEADERS = ADMIN_SECURITY_HEADERS;
exports.COOKIE_NAME = COOKIE_NAME;
exports.LOGIN_PATH = LOGIN_PATH;
exports.requireAdminSessionDb = requireAdminSessionDb;
exports.sha256Base64Url = sha256Base64Url;
exports.clearCookieHeader = clearCookieHeader;

