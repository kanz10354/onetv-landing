const { json, noContent } = require('./_lib/response');
const { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } = require('./_lib/adminAuthDb');
const { query } = require('./_lib/db');

// #region agent log
const __DBG_ENDPOINT = 'http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce';
const http = require('http');
const https = require('https');
function __dbg(payload) {
  try {
    const u = new URL(__DBG_ENDPOINT);
    const body = JSON.stringify(payload);
    const isHttps = u.protocol === 'https:';
    const mod = isHttps ? https : http;
    const req = mod.request(
      {
        hostname: u.hostname,
        port: Number(u.port || (isHttps ? 443 : 80)),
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

let __updatesInited = false;
async function ensureUpdatesTable() {
  if (__updatesInited) return;
  await query(
    `
    CREATE TABLE IF NOT EXISTS public.onetv_update_rules (
      id BIGSERIAL PRIMARY KEY,
      version TEXT NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT true,
      title TEXT NOT NULL,
      text TEXT NOT NULL,
      click_url TEXT,
      label TEXT NOT NULL DEFAULT 'Update',
      targeting_mode TEXT NOT NULL DEFAULT 'global',
      target_countries TEXT[] NOT NULL DEFAULT '{}'::text[],
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_onetv_update_rules_updated_at
      ON public.onetv_update_rules(updated_at DESC);
  `,
    []
  );
  __updatesInited = true;
}

function normalizeCountryList(list) {
  const arr = Array.isArray(list) ? list : [];
  const out = [];
  for (const c of arr) {
    const s = String(c || '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(s)) out.push(s);
  }
  return Array.from(new Set(out));
}

function normalizeTargeting(raw) {
  const mode = String(raw?.targeting_mode || 'global').trim().toLowerCase();
  if (mode === 'countries') {
    return { targeting_mode: 'countries', target_countries: normalizeCountryList(raw?.target_countries) };
  }
  return { targeting_mode: 'global', target_countries: [] };
}

function pickBody(event) {
  try {
    if (!event?.body) return null;
    return JSON.parse(event.body);
  } catch (_) {
    return null;
  }
}

function validateRuleInput(raw, { requireId } = { requireId: false }) {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'invalid_json' };
  const t = normalizeTargeting(raw);
  const out = {
    id: raw.id === undefined ? undefined : Number(raw.id),
    version: String(raw.version || '').trim(),
    enabled: raw.enabled !== false,
    title: String(raw.title || '').trim(),
    text: String(raw.text || '').trim(),
    click_url: raw.click_url ? String(raw.click_url).trim() : null,
    label: String(raw.label || 'Update').trim(),
    targeting_mode: t.targeting_mode,
    target_countries: t.target_countries
  };
  if (requireId) {
    if (!Number.isFinite(out.id) || out.id <= 0) return { ok: false, error: 'missing_id' };
  }
  if (!out.version) return { ok: false, error: 'missing_version' };
  if (!out.title) return { ok: false, error: 'missing_title' };
  if (!out.text) return { ok: false, error: 'missing_text' };
  if (out.click_url && !/^https?:\/\//i.test(out.click_url)) return { ok: false, error: 'invalid_click_url' };
  return { ok: true, value: out };
}

exports.handler = async (event) => {
  // #region agent log
  __dbg({
    sessionId: 'debug-session',
    runId: 'updates-502-pre',
    hypothesisId: 'H_FN_0',
    location: 'api/admin-updates.js:handler',
    message: 'handler entry',
    data: { method: String(event?.httpMethod || ''), path: String(event?.path || '') },
    timestamp: Date.now()
  });
  // #endregion

  const auth = await requireAdminSessionDb(event);
  if (!auth.ok) return auth.response;

  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);

  try {
    await ensureUpdatesTable();
  } catch (_) {
    // Best-effort: if schema init fails, downstream will return a JSON error (not 502).
  }

  if (event.httpMethod === 'GET') {
    // #region agent log
    __dbg({
      sessionId: 'debug-session',
      runId: 'updates-502-pre',
      hypothesisId: 'H_FN_1',
      location: 'api/admin-updates.js:GET',
      message: 'query start',
      data: {},
      timestamp: Date.now()
    });
    // #endregion
    try {
      const res = await query(
        `SELECT id, version, enabled, title, text, click_url, label, targeting_mode, target_countries, updated_at
         FROM public.onetv_update_rules
         ORDER BY updated_at DESC`
      );
      // #region agent log
      __dbg({
        sessionId: 'debug-session',
        runId: 'updates-502-pre',
        hypothesisId: 'H_FN_2',
        location: 'api/admin-updates.js:GET',
        message: 'query success',
        data: { rows: Array.isArray(res?.rows) ? res.rows.length : null },
        timestamp: Date.now()
      });
      // #endregion
      return json(200, { ok: true, updates: res.rows || [] }, ADMIN_SECURITY_HEADERS);
    } catch (e) {
      // #region agent log
      __dbg({
        sessionId: 'debug-session',
        runId: 'updates-502-pre',
        hypothesisId: 'H_FN_ERR',
        location: 'api/admin-updates.js:GET',
        message: 'query failed (will rethrow to preserve 502)',
        data: { code: String(e?.code || ''), message: String(e?.message || '').slice(0, 180) },
        timestamp: Date.now()
      });
      // #endregion
      return json(
        500,
        { error: 'server_error', code: String(e?.code || ''), message: String(e?.message || '').slice(0, 160) },
        ADMIN_SECURITY_HEADERS
      );
    }
  }

  if (event.httpMethod === 'POST') {
    const raw = pickBody(event);
    const v = validateRuleInput(raw, { requireId: false });
    if (!v.ok) return json(400, { error: v.error }, ADMIN_SECURITY_HEADERS);
    const r = v.value;

    // Prevent exact duplicates (version + targeting)
    const dup = await query(
      `SELECT id FROM public.onetv_update_rules
       WHERE version = $1 AND targeting_mode = $2 AND target_countries = $3
       LIMIT 1`,
      [r.version, r.targeting_mode, r.target_countries]
    );
    if (dup.rows && dup.rows.length) return json(409, { error: 'duplicate_rule', id: dup.rows[0].id }, ADMIN_SECURITY_HEADERS);

    const ins = await query(
      `INSERT INTO public.onetv_update_rules
         (version, enabled, title, text, click_url, label, targeting_mode, target_countries, created_at, updated_at)
       VALUES
         ($1,$2,$3,$4,$5,$6,$7,$8,now(),now())
       RETURNING id`,
      [r.version, r.enabled, r.title, r.text, r.click_url, r.label, r.targeting_mode, r.target_countries]
    );
    return json(200, { ok: true, id: ins.rows[0].id }, ADMIN_SECURITY_HEADERS);
  }

  if (event.httpMethod === 'PUT') {
    const raw = pickBody(event);
    const v = validateRuleInput(raw, { requireId: true });
    if (!v.ok) return json(400, { error: v.error }, ADMIN_SECURITY_HEADERS);
    const r = v.value;

    await query(
      `UPDATE public.onetv_update_rules
       SET version = $2,
           enabled = $3,
           title = $4,
           text = $5,
           click_url = $6,
           label = $7,
           targeting_mode = $8,
           target_countries = $9,
           updated_at = now()
       WHERE id = $1`,
      [r.id, r.version, r.enabled, r.title, r.text, r.click_url, r.label, r.targeting_mode, r.target_countries]
    );
    return json(200, { ok: true }, ADMIN_SECURITY_HEADERS);
  }

  if (event.httpMethod === 'DELETE') {
    const idRaw = event?.queryStringParameters?.id;
    const id = Number(idRaw);
    if (!Number.isFinite(id) || id <= 0) return json(400, { error: 'missing_id' }, ADMIN_SECURITY_HEADERS);
    await query(`DELETE FROM public.onetv_update_rules WHERE id = $1`, [id]);
    return json(200, { ok: true }, ADMIN_SECURITY_HEADERS);
  }

  return json(405, { error: 'method_not_allowed' }, ADMIN_SECURITY_HEADERS);
};

