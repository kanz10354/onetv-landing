const { json, noContent } = require('./_lib/response');
const { query } = require('./_lib/db');
const { requireAdminSessionDb, clearCookieHeader, sha256Base64Url, ADMIN_SECURITY_HEADERS } = require('./_lib/adminAuthDb');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' }, ADMIN_SECURITY_HEADERS);

  // If already unauth, still clear cookie.
  try {
    const auth = await requireAdminSessionDb(event);
    if (auth.ok) {
      const tokenHash = sha256Base64Url(auth.token);
      await query(
        `UPDATE public.onetv_admin_sessions
         SET revoked_at = now()
         WHERE session_token_hash = $1 AND revoked_at IS NULL`,
        [tokenHash]
      );
    }
  } catch (_) {}

  return json(200, { ok: true }, { ...ADMIN_SECURITY_HEADERS, 'Set-Cookie': clearCookieHeader() });
};

