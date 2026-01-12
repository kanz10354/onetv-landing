const { json, noContent } = require('./_lib/response');
const { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } = require('./_lib/adminAuthDb');
const { getInstallsTotal } = require('./_lib/installStore');

/**
 * GET /admin/installs
 * Returns total unique installs (one per machine/install_id_hash).
 */
exports.handler = async (event) => {
  const auth = await requireAdminSessionDb(event);
  if (!auth.ok) return auth.response;

  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);
  if (event.httpMethod !== 'GET') return json(405, { error: 'method_not_allowed' }, ADMIN_SECURITY_HEADERS);

  try {
    const total = await getInstallsTotal();
    return json(200, { ok: true, installs_total: total }, ADMIN_SECURITY_HEADERS);
  } catch (e) {
    // Don't break the dashboard; return 0 if DB unavailable.
    return json(200, { ok: true, installs_total: 0, degraded: true }, ADMIN_SECURITY_HEADERS);
  }
};

