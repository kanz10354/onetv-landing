import { toNetlifyEvent, fromNetlifyResult } from '../_shared/adapter.ts';
import { json, noContent } from '../_shared/response.ts';
import { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } from '../_shared/adminAuthDb.ts';
import { withClient } from '../_shared/db.ts';

async function handler(event: Awaited<ReturnType<typeof toNetlifyEvent>>) {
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
            event_agg_daily: Number((a.rows?.[0] as { c?: number })?.c || 0),
            event_agg_hourly: Number((b.rows?.[0] as { c?: number })?.c || 0),
            onetv_installs: Number((c.rows?.[0] as { c?: number })?.c || 0),
            onetv_sessions: Number((d.rows?.[0] as { c?: number })?.c || 0)
          }
        };
      } catch (e) {
        try {
          await client.query('ROLLBACK');
        } catch (_) {}
        throw e;
      }
    });

    return json(200, { ok: true, reset: true, ...result }, ADMIN_SECURITY_HEADERS);
  } catch (_) {
    return json(500, { error: 'server_error' }, ADMIN_SECURITY_HEADERS);
  }
}

Deno.serve(async (req) => fromNetlifyResult(await handler(await toNetlifyEvent(req))));
