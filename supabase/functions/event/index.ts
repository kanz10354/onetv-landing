import { toNetlifyEvent, fromNetlifyResult } from '../_shared/adapter.ts';
import { json, noContent } from '../_shared/response.ts';
import { normalizeSemver } from '../_shared/semver.ts';
import { query } from '../_shared/db.ts';
import { markSessionActive, markSessionInactive } from '../_shared/sessionStore.ts';
import { upsertInstall } from '../_shared/installStore.ts';

const EVENT_TYPES = new Set(['app_open', 'app_close', 'session_ping', 'ad_shown', 'ad_clicked', 'ad_dismissed', 'update_shown', 'update_clicked']);
// Persist only these to analytics aggregates (matches DB constraints).
const AGG_EVENT_TYPES = new Set(['app_open', 'ad_shown', 'ad_clicked', 'update_shown', 'update_clicked']);
const MAX_EVENT_BODY_BYTES = 8192;

function getCountryFromHeaders(headers: Record<string, string>) {
  try {
    const c =
      headers?.['x-country'] ||
      headers?.['X-Country'] ||
      headers?.['cf-ipcountry'] ||
      headers?.['CF-IPCountry'];
    const s = String(c || '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(s)) return s;
  } catch (_) {}
  return 'ZZ';
}

function toUtcHourBucket(ts: number) {
  const d = new Date(ts);
  d.setUTCMinutes(0, 0, 0);
  return d.toISOString();
}

function toUtcDay(ts: number) {
  const d = new Date(ts);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

async function handler(event: Awaited<ReturnType<typeof toNetlifyEvent>>) {
  if (event.httpMethod === 'OPTIONS') return noContent(200);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' });

  const contentLen = Number(event?.headers?.['content-length'] || event?.headers?.['Content-Length'] || 0);
  if (Number.isFinite(contentLen) && contentLen > MAX_EVENT_BODY_BYTES) {
    return json(413, { error: 'payload_too_large' });
  }

  if (event.body && event.body.length > MAX_EVENT_BODY_BYTES) {
    return json(413, { error: 'payload_too_large' });
  }

  let body: Record<string, unknown> | null = null;
  try {
    body = event.body ? JSON.parse(event.body) : {};
  } catch (_) {
    return json(400, { error: 'invalid_json' });
  }

  const event_type = String(body?.event_type || '').trim();
  if (!EVENT_TYPES.has(event_type)) return json(400, { error: 'invalid_event_type' });

  const appVersionHeader = event?.headers?.['x-onetv-app-version'] || event?.headers?.['X-ONETV-App-Version'];
  const app_version_raw = String(body?.app_version || appVersionHeader || '').trim();
  const app_version_norm = normalizeSemver(app_version_raw);
  if (!app_version_norm) return json(400, { error: 'invalid_app_version' });
  const app_version = `${app_version_norm.major}.${app_version_norm.minor}.${app_version_norm.patch}${app_version_norm.pre ? `-${app_version_norm.pre.join('.')}` : ''}`;

  const ad_id = body?.ad_id ? String(body.ad_id).trim() : null;
  const update_version = body?.update_version ? String(body.update_version).trim() : null;
  const install_id_hash = body?.install_id ? String(body.install_id).trim() : '';

  if ((event_type === 'ad_shown' || event_type === 'ad_clicked') && !ad_id) {
    return json(400, { error: 'missing_ad_id' });
  }
  if ((event_type === 'update_shown' || event_type === 'update_clicked') && !update_version) {
    return json(400, { error: 'missing_update_version' });
  }

  const ref_type =
    event_type === 'ad_shown' || event_type === 'ad_clicked' ? 'ad'
      : event_type === 'update_shown' || event_type === 'update_clicked' ? 'update'
      : 'none';
  const ref_id = ref_type === 'ad' ? ad_id : ref_type === 'update' ? update_version : null;

  const country = getCountryFromHeaders(event.headers || {});
  const now = Date.now();

  if (install_id_hash) {
    try {
      await upsertInstall(install_id_hash, country, app_version);
    } catch (_) {}
  }

  if (AGG_EVENT_TYPES.has(event_type)) {
    const hourlyRow = {
      bucket_start: toUtcHourBucket(now),
      country,
      app_version,
      event_type,
      ref_type,
      ref_id
    };
    const dailyRow = {
      day: toUtcDay(now),
      country,
      app_version,
      event_type,
      ref_type,
      ref_id
    };
    try {
      // Write aggregates directly (avoids store selection issues in Edge runtime).
      await Promise.all([
        query(
          `INSERT INTO public.event_agg_hourly
             (bucket_start, country, app_version, event_type, ref_type, ref_id, count)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (bucket_start, country, app_version, event_type, ref_type, ref_id)
           DO UPDATE SET count = public.event_agg_hourly.count + EXCLUDED.count`,
          [hourlyRow.bucket_start, hourlyRow.country, hourlyRow.app_version, hourlyRow.event_type, hourlyRow.ref_type, hourlyRow.ref_id || '', 1]
        ),
        query(
          `INSERT INTO public.event_agg_daily
             (day, country, app_version, event_type, ref_type, ref_id, count)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (day, country, app_version, event_type, ref_type, ref_id)
           DO UPDATE SET count = public.event_agg_daily.count + EXCLUDED.count`,
          [dailyRow.day, dailyRow.country, dailyRow.app_version, dailyRow.event_type, dailyRow.ref_type, dailyRow.ref_id || '', 1]
        )
      ]);
    } catch (e) {
      try {
        console.error('[ONETV][event] aggregation failed', String((e as { code?: string })?.code || ''), String((e as { message?: string })?.message || '').slice(0, 160));
      } catch (_) {}
    }
  }

  const session_id = String(body?.session_id || '').trim();
  if (session_id) {
    try {
      if (event_type === 'app_open' || event_type === 'session_ping') {
        await markSessionActive(session_id, country, app_version);
      } else if (event_type === 'app_close') {
        await markSessionInactive(session_id);
      }
    } catch (e) {
      try {
        console.error('[ONETV][event] session tracking failed', String((e as { code?: string })?.code || ''), String((e as { message?: string })?.message || '').slice(0, 160));
      } catch (_) {}
    }
  }

  return json(202, { ok: true });
}

Deno.serve(async (req) => fromNetlifyResult(await handler(await toNetlifyEvent(req))));
