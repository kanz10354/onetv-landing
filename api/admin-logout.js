const { json, noContent } = require('./_lib/response');
const { query } = require('./_lib/db');
const { requireAdminSessionDb, clearCookieHeader, sha256Base64Url, ADMIN_SECURITY_HEADERS } = require('./_lib/adminAuthDb');

exports.handler = async (event) => {
  // #region agent log
  fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'admin-logout.js:6',message:'Logout attempt started',data:{method:event.httpMethod},timestamp:Date.now(),sessionId:'debug-session',runId:'auth-test',hypothesisId:'B1'})}).catch(()=>{});
  // #endregion
  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' }, ADMIN_SECURITY_HEADERS);

  // If already unauth, still clear cookie.
  try {
    const auth = await requireAdminSessionDb(event);
    // #region agent log
    fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'admin-logout.js:12',message:'Auth check result',data:{authenticated:auth.ok},timestamp:Date.now(),sessionId:'debug-session',runId:'auth-test',hypothesisId:'B1'})}).catch(()=>{});
    // #endregion
    if (auth.ok) {
      const tokenHash = sha256Base64Url(auth.token);
      await query(
        `UPDATE public.onetv_admin_sessions
         SET revoked_at = now()
         WHERE session_token_hash = $1 AND revoked_at IS NULL`,
        [tokenHash]
      );
      // #region agent log
      fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'admin-logout.js:20',message:'Session revoked in DB',data:{tokenHashPrefix:tokenHash.slice(0,8)},timestamp:Date.now(),sessionId:'debug-session',runId:'auth-test',hypothesisId:'B1'})}).catch(()=>{});
      // #endregion
    }
  } catch (_) {}

  return json(200, { ok: true }, { ...ADMIN_SECURITY_HEADERS, 'Set-Cookie': clearCookieHeader() });
};

