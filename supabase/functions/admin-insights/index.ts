import { toNetlifyEvent, fromNetlifyResult } from '../_shared/adapter.ts';
import { json, noContent } from '../_shared/response.ts';
import { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } from '../_shared/adminAuthDb.ts';
import { query } from '../_shared/db.ts';

function clampInt(n: unknown, min: number, max: number, fallback: number) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  const i = Math.trunc(v);
  return Math.max(min, Math.min(max, i));
}

function pickCountry(q: Record<string, string>) {
  const s = String(q?.country || '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(s) ? s : '';
}

function normalizeRows(rows: Record<string, unknown>[]) {
  return rows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      if (v instanceof Date) {
        out[k] = v.toISOString();
      } else {
        out[k] = typeof v === 'bigint' ? Number(v) : v;
      }
    }
    // Ensure day/bucket_start are ISO strings for frontend date slicing.
    if (out.day && typeof out.day === 'string' && out.day.length === 10) {
      out.day = `${out.day}T00:00:00.000Z`;
    }
    return out;
  });
}

async function handler(event: Awaited<ReturnType<typeof toNetlifyEvent>>) {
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

  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, val: unknown) => {
    params.push(val);
    where.push(sql.replace('?', `$${params.length}`));
  };

  try {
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

      const validAdIds = await query(`SELECT id FROM public.onetv_ads`, []);
      const validAdIdSet = new Set((validAdIds.rows || []).map((r) => String((r as { id?: unknown }).id)));

      const filteredTotals = (totals.rows || []).filter((row) => {
        if (!row.ref_type || row.ref_type !== 'ad') return true;
        return validAdIdSet.has(String(row.ref_id));
      });

      const safeRows = normalizeRows(rows.rows || []);
      const safeTotals = normalizeRows(filteredTotals as Record<string, unknown>[]);
      return json(
        200,
        {
          ok: true,
          granularity,
          days,
          filters: { country: country || null, event_type: eventType || null, ref_type: refType || null, ref_id: refId || null },
          rows: safeRows,
          totals: safeTotals
        },
        ADMIN_SECURITY_HEADERS
      );
    }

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

    const validAdIds = await query(`SELECT id FROM public.onetv_ads`, []);
    const validAdIdSet = new Set((validAdIds.rows || []).map((r) => String((r as { id?: unknown }).id)));

    const filteredTotals = (totals.rows || []).filter((row) => {
      if (!row.ref_type || row.ref_type !== 'ad') return true;
      return validAdIdSet.has(String(row.ref_id));
    });

    const safeRows = normalizeRows(rows.rows || []);
    const safeTotals = normalizeRows(filteredTotals as Record<string, unknown>[]);
    return json(
      200,
      {
        ok: true,
        granularity,
        days,
        filters: { country: country || null, event_type: eventType || null, ref_type: refType || null, ref_id: refId || null },
        rows: safeRows,
        totals: safeTotals
      },
      ADMIN_SECURITY_HEADERS
    );
  } catch (e) {
    const code = String((e as { code?: string })?.code || '');
    const message = String((e as { message?: string })?.message || '').slice(0, 200);
    if (code === '42P01') {
      return json(
        200,
        {
          ok: true,
          granularity,
          days,
          filters: { country: country || null, event_type: eventType || null, ref_type: refType || null, ref_id: refId || null },
          rows: [],
          totals: [],
          degraded: true
        },
        ADMIN_SECURITY_HEADERS
      );
    }
    return json(500, { error: 'server_error', code, message }, ADMIN_SECURITY_HEADERS);
  }
}

Deno.serve(async (req) => fromNetlifyResult(await handler(await toNetlifyEvent(req))));
