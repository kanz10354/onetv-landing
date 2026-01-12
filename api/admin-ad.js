const { json, noContent } = require('./_lib/response');
const { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } = require('./_lib/adminAuthDb');
const { withClient } = require('./_lib/db');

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

function validateAdInput(raw) {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'invalid_json' };
  const t = normalizeTargeting(raw);
  const out = {
    id: String(raw.id || '').trim(),
    title: String(raw.title || '').trim(),
    text: String(raw.text || '').trim(),
    image_url: raw.image_url ? String(raw.image_url).trim() : null,
    click_url: String(raw.click_url || '').trim(),
    label: String(raw.label || 'Promotion').trim(),
    targeting_mode: t.targeting_mode,
    target_countries: t.target_countries
  };
  if (!out.id) return { ok: false, error: 'missing_id' };
  if (!out.title) return { ok: false, error: 'missing_title' };
  if (!out.text) return { ok: false, error: 'missing_text' };
  if (!out.click_url) return { ok: false, error: 'missing_click_url' };
  if (!/^https?:\/\//i.test(out.click_url)) return { ok: false, error: 'invalid_click_url' };
  // Allow both http(s):// URLs and data: URLs for images (base64)
  if (out.image_url && !/^(https?:\/\/|data:image\/)/i.test(out.image_url)) return { ok: false, error: 'invalid_image_url' };
  return { ok: true, value: out };
}

exports.handler = async (event) => {
  const auth = await requireAdminSessionDb(event);
  if (!auth.ok) return auth.response;

  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);

  if (event.httpMethod === 'GET') {
    return await withClient(async (client) => {
      const activeRes = await client.query(
        `SELECT id, active, title, text, image_url, click_url, label, targeting_mode, target_countries, updated_at
         FROM public.onetv_ads
         WHERE active = true
         ORDER BY updated_at DESC
         LIMIT 1`
      );
      const adsRes = await client.query(
        `SELECT id, active, title, text, image_url, click_url, label, targeting_mode, target_countries, updated_at
         FROM public.onetv_ads
         ORDER BY updated_at DESC
         LIMIT 25`
      );
      return json(200, { ok: true, active_ad: activeRes.rows[0] || null, ads: adsRes.rows || [] }, ADMIN_SECURITY_HEADERS);
    });
  }

  if (event.httpMethod === 'DELETE') {
    const id = event?.queryStringParameters?.id;
    return await withClient(async (client) => {
      if (id) {
        // Permanently delete specific ad and its associated event data
        const adIdTrimmed = String(id).trim();
        
        // Delete ad record
        await client.query(`DELETE FROM public.onetv_ads WHERE id = $1`, [adIdTrimmed]);
        
        // Delete associated event aggregates (hourly and daily)
        // This removes the ad's insights from analytics
        await client.query(`DELETE FROM public.event_agg_hourly WHERE ref_type = 'ad' AND ref_id = $1`, [adIdTrimmed]);
        await client.query(`DELETE FROM public.event_agg_daily WHERE ref_type = 'ad' AND ref_id = $1`, [adIdTrimmed]);
        
        return json(200, { ok: true }, ADMIN_SECURITY_HEADERS);
      } else {
        // Deactivate current active ad (don't delete insights)
        await client.query(`UPDATE public.onetv_ads SET active = false, updated_at = now() WHERE active = true`);
        return json(200, { ok: true }, ADMIN_SECURITY_HEADERS);
      }
    });
  }

  if (event.httpMethod === 'PUT') {
    const raw = pickBody(event);
    const v = validateAdInput(raw);
    if (!v.ok) return json(400, { error: v.error }, ADMIN_SECURITY_HEADERS);
    const ad = v.value;
    
    // Check if client wants to activate this ad
    const shouldActivate = raw.active === true;

    return await withClient(async (client) => {
      await client.query('BEGIN');
      try {
        // Only deactivate previous ads if we're activating this one
        if (shouldActivate) {
          await client.query(`UPDATE public.onetv_ads SET active = false, updated_at = now() WHERE active = true`);
        }

        await client.query(
          `INSERT INTO public.onetv_ads
             (id, active, title, text, image_url, click_url, label, targeting_mode, target_countries, created_at, updated_at)
           VALUES
             ($1, $2, $3, $4, $5, $6, $7, $8, $9, now(), now())
           ON CONFLICT (id) DO UPDATE SET
             active = $2,
             title = EXCLUDED.title,
             text = EXCLUDED.text,
             image_url = EXCLUDED.image_url,
             click_url = EXCLUDED.click_url,
             label = EXCLUDED.label,
             targeting_mode = EXCLUDED.targeting_mode,
             target_countries = EXCLUDED.target_countries,
             updated_at = now()`,
          [
            ad.id,
            shouldActivate,
            ad.title,
            ad.text,
            ad.image_url,
            ad.click_url,
            ad.label,
            ad.targeting_mode,
            ad.target_countries
          ]
        );

        const activeRes = await client.query(
          `SELECT id, active, title, text, image_url, click_url, label, targeting_mode, target_countries, updated_at
           FROM public.onetv_ads
           WHERE active = true
           ORDER BY updated_at DESC
           LIMIT 1`
        );

        await client.query('COMMIT');
        return json(200, { ok: true, active_ad: activeRes.rows[0] || null }, ADMIN_SECURITY_HEADERS);
      } catch (e) {
        try { await client.query('ROLLBACK'); } catch (_) {}
        throw e;
      }
    });
  }

  return json(405, { error: 'method_not_allowed' });
};

