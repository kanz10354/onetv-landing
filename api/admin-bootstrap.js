const { json, noContent } = require('./_lib/response');
const { query } = require('./_lib/db');
const { normalizeEmail, makeSalt, hashPassword, validatePassword } = require('./_lib/adminPassword');

function parseJsonBody(event) {
  try {
    if (!event?.body) return null;
    return JSON.parse(event.body);
  } catch (_) {
    return null;
  }
}

function getBootstrapToken(headers) {
  const h = headers || {};
  const raw = h['x-onetv-bootstrap-token'] || h['X-ONETV-Bootstrap-Token'] || h.authorization || h.Authorization || '';
  const s = String(raw || '').trim();
  if (!s) return '';
  const m = /^bearer\s+(.+)$/i.exec(s);
  return (m ? m[1] : s).trim();
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return noContent(200);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' });

  const expected = String(process.env.ONETV_ADMIN_BOOTSTRAP_TOKEN || '').trim();
  if (!expected) return json(503, { error: 'bootstrap_not_configured' });

  const got = getBootstrapToken(event.headers);
  if (!got || got !== expected) return json(401, { error: 'unauthorized' });

  // Only allow bootstrap if no admin users exist yet.
  const countRes = await query(`SELECT count(*)::int AS c FROM public.onetv_admin_users`);
  const c = Number(countRes.rows?.[0]?.c || 0);
  if (c > 0) return json(409, { error: 'already_initialized' });

  const body = parseJsonBody(event) || {};
  const email = normalizeEmail(body.email || process.env.ONETV_ADMIN_EMAIL);
  const password = String(body.password || '');
  if (!email) return json(400, { error: 'missing_email' });
  const vp = validatePassword(password);
  if (!vp.ok) return json(400, { error: vp.error });

  const salt = makeSalt();
  const hash = hashPassword(password, salt);
  await query(
    `INSERT INTO public.onetv_admin_users (email, password_salt, password_hash, created_at, updated_at, disabled)
     VALUES ($1, $2, $3, now(), now(), false)`,
    [email, salt, hash]
  );

  return json(200, { ok: true });
};

