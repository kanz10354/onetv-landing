const fs = require('fs');
const path = require('path');

function readJsonFile(p) {
  try {
    if (!fs.existsSync(p)) return null;
    const raw = fs.readFileSync(p, 'utf8');
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

function safeParseJsonEnv(varName) {
  try {
    const raw = String(process.env[varName] || '').trim();
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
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

function normalizeTargeting(obj) {
  const mode = String(obj?.targeting_mode || obj?.targeting?.mode || 'global').trim().toLowerCase();
  if (mode === 'countries') {
    const countries = normalizeCountryList(obj?.target_countries || obj?.targeting?.countries);
    return { targeting_mode: 'countries', target_countries: countries };
  }
  return { targeting_mode: 'global', target_countries: [] };
}

function normalizeActiveAd(raw) {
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

function normalizeUpdateRule(raw) {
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

function loadAdminState() {
  // Primary: env var JSON (set by admin panel later)
  const envState = safeParseJsonEnv('ONETV_ADMIN_STATE_JSON');
  const seeded = envState || readJsonFile(path.join(__dirname, 'admin-seed.json')) || {};
  const ad = normalizeActiveAd(seeded.ad);
  const updatesRaw = Array.isArray(seeded.updates) ? seeded.updates : [];
  const updates = updatesRaw.map(normalizeUpdateRule).filter(Boolean);
  return { ad, updates };
}

exports.loadAdminState = loadAdminState;

