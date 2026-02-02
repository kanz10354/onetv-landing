import { query } from './db.ts';
import { loadAdminState } from './adminStore.ts';

function normalizeCountryList(list: unknown) {
  const arr = Array.isArray(list) ? list : [];
  const out: string[] = [];
  for (const c of arr) {
    const s = String(c || '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(s)) out.push(s);
  }
  return Array.from(new Set(out));
}

function normalizeTargeting(modeRaw: unknown, countriesRaw: unknown) {
  const mode = String(modeRaw || 'global').trim().toLowerCase();
  if (mode === 'countries') {
    return { targeting_mode: 'countries', target_countries: normalizeCountryList(countriesRaw) };
  }
  return { targeting_mode: 'global', target_countries: [] };
}

function normalizeActiveAdFromRow(row: Record<string, unknown> | null) {
  if (!row) return null;
  const t = normalizeTargeting(row.targeting_mode, row.target_countries);
  const ad = {
    id: String(row.id || '').trim(),
    active: Boolean(row.active),
    title: String(row.title || '').trim(),
    text: String(row.text || '').trim(),
    image_url: row.image_url ? String(row.image_url).trim() : null,
    click_url: String(row.click_url || '').trim(),
    label: String(row.label || 'Promotion').trim(),
    targeting_mode: t.targeting_mode,
    target_countries: t.target_countries
  };
  if (!ad.id || !ad.title || !ad.text || !ad.click_url) return null;
  return ad;
}

function normalizeUpdateRuleFromRow(row: Record<string, unknown> | null) {
  if (!row) return null;
  const t = normalizeTargeting(row.targeting_mode, row.target_countries);
  const rule = {
    version: String(row.version || '').trim(),
    enabled: row.enabled !== false,
    title: String(row.title || '').trim(),
    text: String(row.text || '').trim(),
    click_url: row.click_url ? String(row.click_url).trim() : null,
    label: String(row.label || 'Update').trim(),
    targeting_mode: t.targeting_mode,
    target_countries: t.target_countries
  };
  if (!rule.version || !rule.title || !rule.text) return null;
  return rule;
}

export async function loadAdminStateFromDb() {
  const adRes = await query(
    `SELECT id, active, title, text, image_url, click_url, label, targeting_mode, target_countries
     FROM public.onetv_ads
     WHERE active = true
     ORDER BY updated_at DESC
     LIMIT 1`
  );
  const ad = normalizeActiveAdFromRow((adRes.rows[0] as Record<string, unknown>) || null);

  const updRes = await query(
    `SELECT id, version, enabled, title, text, click_url, label, targeting_mode, target_countries
     FROM public.onetv_update_rules
     ORDER BY updated_at DESC`
  );
  const updates = (updRes.rows || []).map((r) => normalizeUpdateRuleFromRow(r as Record<string, unknown>)).filter(Boolean);

  return { ad, updates };
}

export async function loadAdminStateEffective() {
  try {
    return await loadAdminStateFromDb();
  } catch (e) {
    try {
      console.error(
        '[ONETV][admin] loadAdminStateFromDb failed; falling back to env/file',
        String((e as { code?: string })?.code || ''),
        String((e as { message?: string })?.message || '').slice(0, 200)
      );
    } catch (_) {}
    return await loadAdminState();
  }
}
