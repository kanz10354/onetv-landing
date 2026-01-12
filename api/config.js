const { json, noContent } = require('./_lib/response');
const { loadAdminStateEffective } = require('./_lib/adminDbStore');
const { normalizeSemver, compareSemver } = require('./_lib/semver');
const { sha256Hex } = require('./_lib/hash');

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

function matchesTargeting(item, country) {
  if (!item) return false;
  const mode = String(item.targeting_mode || 'global');
  if (mode === 'global') return true;
  if (mode === 'countries') {
    const list = Array.isArray(item.target_countries) ? item.target_countries : [];
    return list.includes(country);
  }
  return false;
}

function pickUpdateRules(allRules, country, appVerNorm) {
  const applicable = allRules
    .filter(r => r && r.enabled !== false)
    .filter(r => matchesTargeting(r, country))
    .filter(r => {
      const rv = normalizeSemver(r.version);
      if (!rv) return false;
      // show if app is outdated
      const d = compareSemver(appVerNorm, rv);
      if (d === null) return false;
      return d < 0;
    })
    .sort((a, b) => {
      const av = normalizeSemver(a.version);
      const bv = normalizeSemver(b.version);
      const d = compareSemver(av, bv);
      return d === null ? 0 : -d; // desc
    });

  // Return only highest applicable update (keeps client simple)
  return applicable.length ? [applicable[0]] : [];
}

exports.handler = async (event, context) => {
  if (event.httpMethod === 'OPTIONS') return noContent(200);
  if (event.httpMethod !== 'GET') return json(405, { error: 'method_not_allowed' });

  const country = getCountryFromContext(event, context);

  // Prefer query param so CDNs can vary cache by URL, but also support header for native clients.
  const appVersionHeader =
    event?.queryStringParameters?.app_version ||
    event?.headers?.['x-onetv-app-version'] ||
    event?.headers?.['X-ONETV-App-Version'];

  const appVerNorm = normalizeSemver(appVersionHeader);
  // If no valid app version is provided, return no updates (safe default)
  const appVerForRules = appVerNorm || normalizeSemver('0.0.0');

  const { ad: adminAd, updates: adminUpdates } = await loadAdminStateEffective();

  // #region agent log
  fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'config.js:71',message:'Config endpoint called',data:{country:country,hasAd:!!adminAd,adActive:adminAd?.active,adId:adminAd?.id,adTargeting:adminAd?.targeting_mode},timestamp:Date.now(),sessionId:'debug-session',runId:'ads-test',hypothesisId:'AD2'})}).catch(()=>{});
  // #endregion
  const selectedAd = (adminAd && adminAd.active && matchesTargeting(adminAd, country))
    ? {
        id: adminAd.id,
        title: adminAd.title,
        text: adminAd.text,
        image_url: adminAd.image_url || null,
        click_url: adminAd.click_url,
        label: adminAd.label || 'Promotion'
      }
    : null;
  // #region agent log
  fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'config.js:80',message:'Ad selection result',data:{adSelected:!!selectedAd,selectedAdId:selectedAd?.id},timestamp:Date.now(),sessionId:'debug-session',runId:'ads-test',hypothesisId:'AD3'})}).catch(()=>{});
  // #endregion

  const selectedUpdates = appVerNorm ? pickUpdateRules(adminUpdates, country, appVerForRules) : [];
  const updatesOut = selectedUpdates.map(u => ({
    version: u.version,
    title: u.title,
    text: u.text,
    click_url: u.click_url || null,
    label: u.label || 'Update'
  }));

  const payload = {
    schema_version: '1',
    country,
    ad: selectedAd,
    updates: updatesOut
  };

  // config_version is derived from the effective, already-filtered payload
  // (includes country and selected update for this app version)
  const config_version = sha256Hex(payload);
  const etag = `"${config_version}"`;
  const vary = 'X-ONETV-App-Version';

  const inm = String(event?.headers?.['if-none-match'] || event?.headers?.['If-None-Match'] || '').trim();
  if (inm && inm === etag) {
    return noContent(304, { ETag: etag, Vary: vary, 'Cache-Control': 'public, max-age=300' });
  }

  return json(
    200,
    { ...payload, config_version },
    { ETag: etag, Vary: vary, 'Cache-Control': 'public, max-age=300' }
  );
};

