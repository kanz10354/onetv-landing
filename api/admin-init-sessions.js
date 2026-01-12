const { json, noContent } = require('./_lib/response');
const { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } = require('./_lib/adminAuthDb');
const { initSessionsTable } = require('./_lib/sessionStore');

/**
 * POST /admin/init-sessions
 * One-time initialization of sessions table
 */
exports.handler = async (event) => {
  const auth = await requireAdminSessionDb(event);
  if (!auth.ok) return auth.response;

  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' }, ADMIN_SECURITY_HEADERS);

  try {
    await initSessionsTable();
    return json(200, {
      ok: true,
      message: 'Sessions table initialized successfully'
    }, ADMIN_SECURITY_HEADERS);
  } catch (error) {
    console.error('[admin-init-sessions] Error:', error);
    return json(500, { error: 'server_error', message: String(error.message) }, ADMIN_SECURITY_HEADERS);
  }
};
