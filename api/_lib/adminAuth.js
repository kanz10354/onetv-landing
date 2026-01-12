const crypto = require('crypto');
const { json, noContent } = require('./response');

const ADMIN_SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet'
};

const COOKIE_NAME = '__Host-onetv_control';
const LOGIN_PATH = '/_/control/login.html';

function getCookieSecret() {
  const s = String(process.env.ONETV_ADMIN_SESSION_SECRET || '').trim();
  if (s) return s;
  // Derive from password (or legacy token) if no dedicated secret is set.
  return String(process.env.ONETV_ADMIN_PASSWORD || process.env.ONETV_ADMIN_TOKEN || '').trim();
}

function sign(payload, secret) {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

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

function isSessionValid(cookieValue, secret) {
  if (!cookieValue || !secret) return false;
  const parts = String(cookieValue).split('.');
  // v1.exp.nonce.sig
  if (parts.length !== 4) return false;
  const [v, expStr, nonce, sig] = parts;
  if (v !== 'v1') return false;
  if (!/^\d+$/.test(expStr)) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp)) return false;
  const now = Math.floor(Date.now() / 1000);
  if (exp < now) return false;
  if (!nonce) return false;
  const payload = `v1.${expStr}.${nonce}`;
  const expectedSig = sign(payload, secret);
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function wantsJson(event) {
  const h = event?.headers || {};
  const accept = String(h.accept || h.Accept || '').toLowerCase();
  return accept.includes('application/json');
}

function unauthorizedResponse(event) {
  // Requirement: redirect unauthenticated users to login page.
  // For JSON clients, return 401 with a pointer to login.
  if (wantsJson(event)) {
    return json(401, { error: 'unauthorized', login: LOGIN_PATH }, ADMIN_SECURITY_HEADERS);
  }
  return {
    statusCode: 302,
    headers: { ...ADMIN_SECURITY_HEADERS, Location: LOGIN_PATH },
    body: ''
  };
}

function requireAdminSession(event) {
  if (event.httpMethod === 'OPTIONS') return { ok: false, response: noContent(200, ADMIN_SECURITY_HEADERS) };

  const secret = getCookieSecret();
  if (!secret) {
    return { ok: false, response: json(503, { error: 'admin_not_configured' }, ADMIN_SECURITY_HEADERS) };
  }

  const cookies = parseCookieHeader(event?.headers?.cookie || event?.headers?.Cookie);
  const session = cookies[COOKIE_NAME];
  if (!isSessionValid(session, secret)) {
    return { ok: false, response: unauthorizedResponse(event) };
  }
  return { ok: true, headers: ADMIN_SECURITY_HEADERS };
}

exports.requireAdminSession = requireAdminSession;
exports.ADMIN_SECURITY_HEADERS = ADMIN_SECURITY_HEADERS;
exports.LOGIN_PATH = LOGIN_PATH;

