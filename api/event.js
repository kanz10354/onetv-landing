const { json, noContent } = require('./_lib/response');
const { normalizeSemver } = require('./_lib/semver');
const { getAggStore } = require('./_lib/eventAggStore');
const { markSessionActive, markSessionInactive } = require('./_lib/sessionStore');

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

// NOTE: session_ping is used ONLY for real-time presence (last_seen), and is NOT aggregated.
const EVENT_TYPES = new Set(['app_open', 'app_close', 'session_ping', 'ad_shown', 'ad_clicked', 'update_shown', 'update_clicked']);

function getCountryFromContext(event, context) {
  try {
    const c =
      context?.geo?.country?.code ||
      context?.geo?.country ||
      event?.headers?.['x-country'] ||
      event?.headers?.['X-Country'];
    const s = String(c || '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(s)) return s;
  } catch (_) {}
  return 'ZZ';
}

function toUtcHourBucket(ts) {
  const d = new Date(ts);
  d.setUTCMinutes(0, 0, 0);
  return d.toISOString(); // ISO string bucket key (UTC hour)
}

function toUtcDay(ts) {
  const d = new Date(ts);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

exports.handler = async (event, context) => {
  if (event.httpMethod === 'OPTIONS') return noContent(200);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' });

  let body = null;
  try {
    body = event.body ? JSON.parse(event.body) : {};
  } catch (_) {
    return json(400, { error: 'invalid_json' });
  }

  const event_type = String(body?.event_type || '').trim();
  if (!EVENT_TYPES.has(event_type)) return json(400, { error: 'invalid_event_type' });
  // #region agent log
  __dbg({
    sessionId: 'debug-session',
    runId: 'active-now-pre',
    hypothesisId: 'H3_event_ingest',
    location: 'api/event.js:handler',
    message: 'event received',
    data: { event_type, has_session_id: Boolean(String(body?.session_id || '').trim()) },
    timestamp: Date.now(),
  });
  // #endregion

  const appVersionHeader = event?.headers?.['x-onetv-app-version'] || event?.headers?.['X-ONETV-App-Version'];
  const app_version_raw = String(body?.app_version || appVersionHeader || '').trim();
  const app_version_norm = normalizeSemver(app_version_raw);
  if (!app_version_norm) return json(400, { error: 'invalid_app_version' });
  const app_version = `${app_version_norm.major}.${app_version_norm.minor}.${app_version_norm.patch}${app_version_norm.pre ? `-${app_version_norm.pre.join('.')}` : ''}`;

  const ad_id = body?.ad_id ? String(body.ad_id).trim() : null;
  const update_version = body?.update_version ? String(body.update_version).trim() : null;

  if ((event_type === 'ad_shown' || event_type === 'ad_clicked') && !ad_id) {
    return json(400, { error: 'missing_ad_id' });
  }
  if ((event_type === 'update_shown' || event_type === 'update_clicked') && !update_version) {
    return json(400, { error: 'missing_update_version' });
  }

  const ref_type =
    (event_type === 'ad_shown' || event_type === 'ad_clicked') ? 'ad'
    : (event_type === 'update_shown' || event_type === 'update_clicked') ? 'update'
    : 'none';
  const ref_id = ref_type === 'ad' ? ad_id : ref_type === 'update' ? update_version : null;

  const country = getCountryFromContext(event, context);
  const now = Date.now();

  // Aggregate only analytics events (never session_ping)
  if (event_type !== 'session_ping') {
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

    const store = getAggStore();
    try {
      await Promise.all([
        store.incrHourly(hourlyRow, 1),
        store.incrDaily(dailyRow, 1)
      ]);
    } catch (e) {
      // Privacy-first behavior: never fail the app UX because analytics is down.
      try { console.error('[ONETV][event] aggregation failed', String(e?.code || ''), String(e?.message || '').slice(0, 160)); } catch (_) {}
    }
  }

  // Real-time session tracking
  const session_id = String(body?.session_id || '').trim();
  if (session_id) {
    try {
      if (event_type === 'app_open' || event_type === 'session_ping') {
        await markSessionActive(session_id, country, app_version);
      } else if (event_type === 'app_close') {
        await markSessionInactive(session_id);
      }
      // #region agent log
      __dbg({
        sessionId: 'debug-session',
        runId: 'active-now-pre',
        hypothesisId: 'H3_event_ingest',
        location: 'api/event.js:session',
        message: 'session updated',
        data: { event_type, session_id_prefix: session_id.slice(0, 8), country, app_version },
        timestamp: Date.now(),
      });
      // #endregion
    } catch (e) {
      try { console.error('[ONETV][event] session tracking failed', String(e?.code || ''), String(e?.message || '').slice(0, 160)); } catch (_) {}
    }
  }

  return json(202, { ok: true });
};

