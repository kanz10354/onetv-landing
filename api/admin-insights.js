const { json, noContent } = require('./_lib/response');
const { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } = require('./_lib/adminAuthDb');
const { query } = require('./_lib/db');

function clampInt(n, min, max, fallback) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  const i = Math.trunc(v);
  return Math.max(min, Math.min(max, i));
}

function pickCountry(q) {
  const s = String(q?.country || '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(s) ? s : '';
}

exports.handler = async (event) => {
  const auth = await requireAdminSessionDb(event);
  if (!auth.ok) return auth.response;

  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);
  if (event.httpMethod !== 'GET') return json(405, { error: 'method_not_allowed' }, ADMIN_SECURITY_HEADERS);

  const q = event?.queryStringParameters || {};
  const granularity = String(q.granularity || 'daily').trim().toLowerCase() === 'hourly' ? 'hourly' : 'daily';
  const days = clampInt(q.days, 1, 180, 30);
  const country = pickCountry(q);
  const eventType = String(q.event_type || '').trim();
  const refType = String(q.ref_type || '').trim();
  const refId = String(q.ref_id || '').trim();

  const where = [];
  const params = [];
  const add = (sql, val) => {
    params.push(val);
    where.push(sql.replace('?', `$${params.length}`));
  };

  if (granularity === 'daily') {
    add(`day >= (current_date - (?::int) * interval '1 day')`, days - 1);
    if (country) add(`country = ?`, country);
    if (eventType) add(`event_type = ?`, eventType);
    if (refType) add(`ref_type = ?`, refType);
    if (refId) add(`ref_id = ?`, refId);

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const rows = await query(
      `SELECT day, country, app_version, event_type, ref_type, ref_id, sum(count)::bigint AS count
       FROM public.event_agg_daily
       ${whereSql}
       GROUP BY day, country, app_version, event_type, ref_type, ref_id
       ORDER BY day DESC, count DESC
       LIMIT 5000`,
      params
    );

    const totals = await query(
      `SELECT day, event_type, ref_type, ref_id, sum(count)::bigint AS count
       FROM public.event_agg_daily
       ${whereSql}
       GROUP BY day, event_type, ref_type, ref_id
       ORDER BY day DESC, event_type ASC
       LIMIT 5000`,
      params
    );

    // Filter out events for deleted ads
    const validAdIds = await query(
      `SELECT id FROM public.onetv_ads`,
      []
    );
    const validAdIdSet = new Set((validAdIds.rows || []).map(r => String(r.id)));
    
    const filteredTotals = (totals.rows || []).filter(row => {
      // Keep non-ad events (app_open, update_shown, etc.)
      if (!row.ref_type || row.ref_type !== 'ad') return true;
      // Keep ad events only if ad still exists
      return validAdIdSet.has(String(row.ref_id));
    });

    return json(200, {
      ok: true,
      granularity,
      days,
      filters: { country: country || null, event_type: eventType || null, ref_type: refType || null, ref_id: refId || null },
      rows: rows.rows || [],
      totals: filteredTotals
    }, ADMIN_SECURITY_HEADERS);
  }

  // hourly
  add(`bucket_start >= (date_trunc('hour', now()) - (?::int) * interval '1 day')`, days);
  if (country) add(`country = ?`, country);
  if (eventType) add(`event_type = ?`, eventType);
  if (refType) add(`ref_type = ?`, refType);
  if (refId) add(`ref_id = ?`, refId);
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const rows = await query(
    `SELECT bucket_start, country, app_version, event_type, ref_type, ref_id, sum(count)::bigint AS count
     FROM public.event_agg_hourly
     ${whereSql}
     GROUP BY bucket_start, country, app_version, event_type, ref_type, ref_id
     ORDER BY bucket_start DESC, count DESC
     LIMIT 5000`,
    params
  );

  const totals = await query(
    `SELECT bucket_start, event_type, ref_type, ref_id, sum(count)::bigint AS count
     FROM public.event_agg_hourly
     ${whereSql}
     GROUP BY bucket_start, event_type, ref_type, ref_id
     ORDER BY bucket_start DESC, event_type ASC
     LIMIT 5000`,
    params
  );

  // Filter out events for deleted ads
  const validAdIds = await query(
    `SELECT id FROM public.onetv_ads`,
    []
  );
  const validAdIdSet = new Set((validAdIds.rows || []).map(r => String(r.id)));
  
  const filteredTotals = (totals.rows || []).filter(row => {
    // Keep non-ad events (app_open, update_shown, etc.)
    if (!row.ref_type || row.ref_type !== 'ad') return true;
    // Keep ad events only if ad still exists
    return validAdIdSet.has(String(row.ref_id));
  });

  return json(200, {
    ok: true,
    granularity,
    days,
    filters: { country: country || null, event_type: eventType || null, ref_type: refType || null, ref_id: refId || null },
    rows: rows.rows || [],
    totals: filteredTotals
  }, ADMIN_SECURITY_HEADERS);
};

