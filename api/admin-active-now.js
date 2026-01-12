const { json, noContent } = require('./_lib/response');
const { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } = require('./_lib/adminAuthDb');
const { query } = require('./_lib/db');

/**
 * GET /admin/active-now
 * Returns the count of app_open events in the last hour as a proxy for active users
 */
exports.handler = async (event) => {
  const auth = await requireAdminSessionDb(event);
  if (!auth.ok) return auth.response;

  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);
  if (event.httpMethod !== 'GET') return json(405, { error: 'method_not_allowed' }, ADMIN_SECURITY_HEADERS);

  try {
    // Query app_open events from the last hour (hourly aggregates)
    const result = await query(
      `SELECT COALESCE(SUM(count), 0)::int AS active_count
       FROM public.event_agg_hourly
       WHERE event_type = 'app_open'
         AND bucket_start >= NOW() - INTERVAL '1 hour'`,
      []
    );

    const activeCount = result.rows[0]?.active_count || 0;

    return json(200, {
      ok: true,
      active_count: activeCount,
      period: 'last_hour'
    }, ADMIN_SECURITY_HEADERS);
  } catch (error) {
    console.error('[admin-active-now] Error:', error);
    return json(500, { error: 'server_error' }, ADMIN_SECURITY_HEADERS);
  }
};
