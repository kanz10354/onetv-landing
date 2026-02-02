function normalizeCountryList(list: unknown) {
  const arr = Array.isArray(list) ? list : [];
  const out: string[] = [];
  for (const c of arr) {
    const s = String(c || '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(s)) out.push(s);
  }
  return Array.from(new Set(out));
}

function normalizeTargeting(obj: Record<string, unknown>) {
  const mode = String((obj?.targeting_mode as string) || (obj?.targeting as { mode?: string })?.mode || 'global')
    .trim()
    .toLowerCase();
  if (mode === 'countries') {
    const countries = normalizeCountryList(
      (obj?.target_countries as unknown) || (obj?.targeting as { countries?: unknown })?.countries
    );
    return { targeting_mode: 'countries', target_countries: countries };
  }
  return { targeting_mode: 'global', target_countries: [] };
}

function normalizeActiveAd(raw: Record<string, unknown> | null) {
  if (!raw || typeof raw !== 'object') return null;
  const t = normalizeTargeting(raw);
  const ad = {
    id: String(raw.id || '').trim(),
    active: Boolean(raw.active),
    title: String(raw.title || '').trim(),
    text: String(raw.text || '').trim(),
    image_url: raw.image_url ? String(raw.image_url).trim() : null,
    click_url: String(raw.click_url || '').trim(),
    label: String(raw.label || 'Promotion').trim(),
    targeting_mode: t.targeting_mode,
    target_countries: t.target_countries
  };
  if (!ad.id || !ad.title || !ad.text || !ad.click_url) return null;
  return ad;
}

function normalizeUpdateRule(raw: Record<string, unknown> | null) {
  if (!raw || typeof raw !== 'object') return null;
  const t = normalizeTargeting(raw);
  const rule = {
    version: String(raw.version || '').trim(),
    enabled: raw.enabled !== false,
    title: String(raw.title || '').trim(),
    text: String(raw.text || '').trim(),
    click_url: raw.click_url ? String(raw.click_url).trim() : null,
    label: String(raw.label || 'Update').trim(),
    targeting_mode: t.targeting_mode,
    target_countries: t.target_countries
  };
  if (!rule.version || !rule.title || !rule.text) return null;
  return rule;
}

async function readJsonFile(url: URL) {
  try {
    const raw = await Deno.readTextFile(url);
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

function safeParseJsonEnv(varName: string) {
  try {
    const raw = String(Deno.env.get(varName) || '').trim();
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

export async function loadAdminState() {
  const envState = safeParseJsonEnv('ONETV_ADMIN_STATE_JSON');
  const fileState = await readJsonFile(new URL('./admin-seed.json', import.meta.url));
  const seeded = envState || fileState || {};
  const ad = normalizeActiveAd(seeded.ad || null);
  const updatesRaw = Array.isArray(seeded.updates) ? seeded.updates : [];
  const updates = updatesRaw.map(normalizeUpdateRule).filter(Boolean);
  return { ad, updates };
}
