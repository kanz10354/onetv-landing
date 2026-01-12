const { json, noContent } = require('./_lib/response');
const { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } = require('./_lib/adminAuthDb');
const { getActiveSessionCount } = require('./_lib/sessionStore');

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

    return json(200, {
      ok: true,
      active_count: activeCount,
      period: 'real_time'
    }, ADMIN_SECURITY_HEADERS);
  } catch (error) {
    console.error('[admin-active-now] Error:', error);
    // Never 500 the dashboard; return safe 0 while we debug.
    return json(200, { ok: true, active_count: 0, period: 'real_time', degraded: true }, ADMIN_SECURITY_HEADERS);
  }
};
