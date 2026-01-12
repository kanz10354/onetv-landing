const { json, noContent } = require('./_lib/response');
const { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } = require('./_lib/adminAuthDb');
const { withClient } = require('./_lib/db');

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
 * POST /admin/reset-analytics
 *
 * DANGEROUS: wipes analytics + installs + sessions.
 * Requires header: X-ONETV-Confirm: RESET_ANALYTICS
 */
exports.handler = async (event) => {
  const auth = await requireAdminSessionDb(event);
  if (!auth.ok) return auth.response;

  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' }, ADMIN_SECURITY_HEADERS);

  const confirm = String(event?.headers?.['x-onetv-confirm'] || event?.headers?.['X-ONETV-Confirm'] || '').trim();
  if (confirm !== 'RESET_ANALYTICS') {
    return json(400, { error: 'missing_confirm', hint: 'Send header X-ONETV-Confirm: RESET_ANALYTICS' }, ADMIN_SECURITY_HEADERS);
  }

  try {
    const result = await withClient(async (client) => {
      await client.query('BEGIN');
      try {
        const a = await client.query('SELECT COUNT(*)::bigint AS c FROM public.event_agg_daily');
        const b = await client.query('SELECT COUNT(*)::bigint AS c FROM public.event_agg_hourly');
        const c = await client.query('SELECT COUNT(*)::bigint AS c FROM public.onetv_installs');
        const d = await client.query('SELECT COUNT(*)::bigint AS c FROM public.onetv_sessions');

        await client.query('TRUNCATE TABLE public.event_agg_daily');
        await client.query('TRUNCATE TABLE public.event_agg_hourly');
        await client.query('TRUNCATE TABLE public.onetv_installs');
        await client.query('TRUNCATE TABLE public.onetv_sessions');

        await client.query('COMMIT');
        return {
          before: {
            event_agg_daily: Number(a.rows?.[0]?.c || 0),
            event_agg_hourly: Number(b.rows?.[0]?.c || 0),
            onetv_installs: Number(c.rows?.[0]?.c || 0),
            onetv_sessions: Number(d.rows?.[0]?.c || 0),
          }
        };
      } catch (e) {
        try { await client.query('ROLLBACK'); } catch (_) {}
        throw e;
      }
    });

    // #region agent log
    __dbg({
      sessionId: 'debug-session',
      runId: 'reset-analytics',
      hypothesisId: 'H_RESET',
      location: 'api/admin-reset-analytics.js:handler',
      message: 'analytics reset executed',
      data: result,
      timestamp: Date.now(),
    });
    // #endregion

    return json(200, { ok: true, reset: true, ...result }, ADMIN_SECURITY_HEADERS);
  } catch (e) {
    // #region agent log
    __dbg({
      sessionId: 'debug-session',
      runId: 'reset-analytics',
      hypothesisId: 'H_RESET',
      location: 'api/admin-reset-analytics.js:handler',
      message: 'analytics reset failed',
      data: { err: String(e?.message || e || '').slice(0, 200) },
      timestamp: Date.now(),
    });
    // #endregion
    return json(500, { error: 'server_error' }, ADMIN_SECURITY_HEADERS);
  }
};

