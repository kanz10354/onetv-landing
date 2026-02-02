import { toNetlifyEvent, fromNetlifyResult } from '../_shared/adapter.ts';
import { json, noContent } from '../_shared/response.ts';
import { loadAdminStateEffective } from '../_shared/adminDbStore.ts';
import { normalizeSemver, compareSemver } from '../_shared/semver.ts';
import { sha256HexFrom } from '../_shared/hash.ts';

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

function matchesTargeting(item: Record<string, unknown> | null, country: string) {
  if (!item) return false;
  const mode = String(item.targeting_mode || 'global');
  if (mode === 'global') return true;
  if (mode === 'countries') {
    const list = Array.isArray(item.target_countries) ? item.target_countries : [];
    return list.includes(country);
  }
  return false;
}

function pickUpdateRules(allRules: Record<string, unknown>[], country: string, appVerNorm: ReturnType<typeof normalizeSemver>) {
  const applicable = allRules
    .filter((r) => r && (r as { enabled?: boolean }).enabled !== false)
    .filter((r) => matchesTargeting(r as Record<string, unknown>, country))
    .filter((r) => {
      const rv = normalizeSemver((r as { version?: string }).version || '');
      if (!rv) return false;
      const d = compareSemver(appVerNorm, rv);
      if (d === null) return false;
      return d < 0;
    })
    .sort((a, b) => {
      const av = normalizeSemver((a as { version?: string }).version || '');
      const bv = normalizeSemver((b as { version?: string }).version || '');
      const d = compareSemver(av, bv);
      return d === null ? 0 : -d;
    });

  return applicable.length ? [applicable[0]] : [];
}

async function handler(event: Awaited<ReturnType<typeof toNetlifyEvent>>) {
  if (event.httpMethod === 'OPTIONS') return noContent(200);
  if (event.httpMethod !== 'GET') return json(405, { error: 'method_not_allowed' });

  const country = getCountryFromHeaders(event.headers || {});
  const appVersionHeader =
    event?.queryStringParameters?.app_version ||
    event?.headers?.['x-onetv-app-version'] ||
    event?.headers?.['X-ONETV-App-Version'];

  const appVerNorm = normalizeSemver(appVersionHeader);
  const appVerForRules = appVerNorm || normalizeSemver('0.0.0');

  const { ad: adminAd, updates: adminUpdates } = await loadAdminStateEffective();

  const selectedAd = adminAd && adminAd.active && matchesTargeting(adminAd as Record<string, unknown>, country)
    ? {
        id: adminAd.id,
        title: adminAd.title,
        text: adminAd.text,
        image_url: adminAd.image_url || null,
        click_url: adminAd.click_url,
        label: adminAd.label || 'Promotion'
      }
    : null;

  const selectedUpdates = appVerNorm ? pickUpdateRules(adminUpdates as Record<string, unknown>[], country, appVerForRules) : [];
  const updatesOut = selectedUpdates.map((u) => ({
    version: String((u as { version?: string }).version || ''),
    title: String((u as { title?: string }).title || ''),
    text: String((u as { text?: string }).text || ''),
    click_url: (u as { click_url?: string }).click_url || null,
    label: String((u as { label?: string }).label || 'Update')
  }));

  const payload = {
    schema_version: '1',
    country,
    ad: selectedAd,
    updates: updatesOut
  };

  const config_version = await sha256HexFrom(payload);
  const etag = `"${config_version}"`;
  const vary = 'X-ONETV-App-Version';

  const inm = String(event?.headers?.['if-none-match'] || event?.headers?.['If-None-Match'] || '').trim();
  if (inm && inm === etag) {
    return noContent(304, { ETag: etag, Vary: vary, 'Cache-Control': 'no-store' });
  }

  return json(200, { ...payload, config_version }, { ETag: etag, Vary: vary, 'Cache-Control': 'no-store' });
}

Deno.serve(async (req) => fromNetlifyResult(await handler(await toNetlifyEvent(req))));
