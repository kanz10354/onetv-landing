const { query } = require('./db');

let __installsInited = false;
let __installsInitPromise = null;

async function initInstallsTable() {
  await query(
    `
    CREATE TABLE IF NOT EXISTS public.onetv_installs (
      install_id_hash TEXT PRIMARY KEY,
      country TEXT,
      app_version TEXT,
      first_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_onetv_installs_last_seen
      ON public.onetv_installs(last_seen DESC);
  `,
    []
  );
}

async function ensureInstallsTable() {
  if (__installsInited) return;
  if (__installsInitPromise) return await __installsInitPromise;
  __installsInitPromise = (async () => {
    await initInstallsTable();
    __installsInited = true;
  })();
  try {
    await __installsInitPromise;
  } finally {
    __installsInitPromise = null;
  }
}

function isSha256Hex(s) {
  return /^[a-f0-9]{64}$/i.test(String(s || '').trim());
}

async function upsertInstall(installIdHash, country, appVersion) {
  await ensureInstallsTable();
  const id = String(installIdHash || '').trim().toLowerCase();
  if (!isSha256Hex(id)) return { ok: false, error: 'invalid_install_id' };

  // #region agent log
  const https = require('https');
  function __dbg(payload) {
    try {
      const u = new URL('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce');
      const body = JSON.stringify(payload);
      const req = https.request({ hostname: u.hostname, port: Number(u.port || 443), path: u.pathname + u.search, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } }, () => {});
      req.on('error', () => {});
      req.end(body);
    } catch (_) {}
  }
  
  // Check if install_id already exists BEFORE upsert
  let wasExisting = false;
  try {
    const check = await query(`SELECT 1 FROM public.onetv_installs WHERE install_id_hash = $1 LIMIT 1`, [id]);
    wasExisting = check.rows && check.rows.length > 0;
  } catch (_) {}
  // #endregion

  await query(
    `
    INSERT INTO public.onetv_installs (install_id_hash, country, app_version, first_seen, last_seen)
    VALUES ($1, $2, $3, NOW(), NOW())
    ON CONFLICT (install_id_hash)
    DO UPDATE SET
      last_seen = NOW(),
      country = EXCLUDED.country,
      app_version = EXCLUDED.app_version
  `,
    [id, String(country || 'ZZ'), String(appVersion || '')]
  );
  
  // #region agent log
  __dbg({
    sessionId: 'debug-session',
    runId: 'install-id-test',
    hypothesisId: 'H3',
    location: 'api/_lib/installStore.js:upsertInstall',
    message: wasExisting ? 'UPDATED existing install_id (last_seen)' : 'INSERTED new install_id',
    data: { install_id_hash_prefix: id.slice(0, 12), wasExisting, country, appVersion },
    timestamp: Date.now(),
  });
  // #endregion
  
  return { ok: true };
}

async function getInstallsTotal() {
  await ensureInstallsTable();
  const res = await query(`SELECT COUNT(*)::bigint AS count FROM public.onetv_installs`, []);
  return Number(res.rows?.[0]?.count || 0);
}

module.exports = {
  ensureInstallsTable,
  upsertInstall,
  getInstallsTotal,
};

