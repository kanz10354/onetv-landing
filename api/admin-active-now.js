const { json, noContent } = require('./_lib/response');
const { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } = require('./_lib/adminAuthDb');
const { getActiveSessionCount } = require('./_lib/sessionStore');

// #region agent log
const __DBG_ENDPOINT = 'http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce';
const https = require('https');
function __dbg(payload) {
  try {
    const u = new URL(__DBG_ENDPOINT);
    const body = JSON.stringify(payload);
    const req = https.request(
      {
        hostname: u.hostname,
        port: Number(u.port || 443),
        path: u.pathname + u.search,
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
      },
      () => {}
    );
    req.on('error', () => {});
    req.end(body);
  } catch (_) {}
}
// #endregion

/**
 * GET /admin/active-now
 * Returns real-time count of active sessions (last 2 minutes of activity)
 */
exports.handler = async (event) => {
  const auth = await requireAdminSessionDb(event);
  if (!auth.ok) return auth.response;

  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);
  if (event.httpMethod !== 'GET') return json(405, { error: 'method_not_allowed' }, ADMIN_SECURITY_HEADERS);

  try {
    const activeCount = await getActiveSessionCount();
    // #region agent log
    __dbg({
      sessionId: 'debug-session',
      runId: 'active-now-pre',
      hypothesisId: 'H2_backend_active_now',
      location: 'api/admin-active-now.js:handler',
      message: 'active-now computed',
      data: { active_count: activeCount },
      timestamp: Date.now(),
    });
    // #endregion

    return json(200, {
      ok: true,
      active_count: activeCount,
      period: 'real_time'
    }, ADMIN_SECURITY_HEADERS);
  } catch (error) {
    // #region agent log
    __dbg({
      sessionId: 'debug-session',
      runId: 'active-now-pre',
      hypothesisId: 'H2_backend_active_now',
      location: 'api/admin-active-now.js:handler',
      message: 'active-now failed',
      data: { err: String(error?.message || error || '').slice(0, 180) },
      timestamp: Date.now(),
    });
    // #endregion
    console.error('[admin-active-now] Error:', error);
    // Never 500 the dashboard; return safe 0 while we debug.
    return json(200, { ok: true, active_count: 0, period: 'real_time', degraded: true }, ADMIN_SECURITY_HEADERS);
  }
};
