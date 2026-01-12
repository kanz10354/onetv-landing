const { json, noContent } = require('./_lib/response');
const { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } = require('./_lib/adminAuthDb');
const { loadAdminStateFromDb } = require('./_lib/adminDbStore');

exports.handler = async (event) => {
  const auth = await requireAdminSessionDb(event);
  if (!auth.ok) return auth.response;

  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);
  if (event.httpMethod !== 'GET') return json(405, { error: 'method_not_allowed' });

  const state = await loadAdminStateFromDb();
  return json(200, { ok: true, state, server_time: new Date().toISOString() }, ADMIN_SECURITY_HEADERS);
};

