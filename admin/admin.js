function $(id) {
  return document.getElementById(id);
}

const API_BASE = '/api';

function getToken() {
  return sessionStorage.getItem('onetv_admin_token') || '';
}

function setToken(t) {
  const v = String(t || '').trim();
  if (v) sessionStorage.setItem('onetv_admin_token', v);
  else sessionStorage.removeItem('onetv_admin_token');
}

function authHeaders() {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

function showNotice(kind, msg) {
  const el = $('notice');
  if (!msg) {
    el.hidden = true;
    el.textContent = '';
    el.className = 'notice';
    return;
  }
  el.hidden = false;
  el.textContent = msg;
  el.className = `notice ${kind === 'ok' ? 'ok' : 'err'}`;
}

function parseCountries(text) {
  return String(text || '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z]{2}$/.test(s));
}

function apiPath(path) {
  const p = String(path || '');
  if (p.startsWith('/api/')) return p;
  if (p.startsWith('/admin/')) return `${API_BASE}${p}`;
  if (p.startsWith('/config')) return `${API_BASE}/config${p.slice('/config'.length)}`;
  if (p.startsWith('/event')) return `${API_BASE}/event${p.slice('/event'.length)}`;
  return p;
}

async function api(path, opts = {}) {
  const res = await fetch(apiPath(path), {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
      ...authHeaders()
    }
  });
  const txt = await res.text();
  let body = {};
  try {
    body = txt ? JSON.parse(txt) : {};
  } catch (_) {}
  if (!res.ok) {
    const err = body?.error || `http_${res.status}`;
    throw new Error(err);
  }
  return body;
}

function setTab(tab) {
  for (const btn of document.querySelectorAll('.tab')) {
    btn.classList.toggle('isActive', btn.dataset.tab === tab);
  }
  $('tab-ads').hidden = tab !== 'ads';
  $('tab-updates').hidden = tab !== 'updates';
  $('tab-insights').hidden = tab !== 'insights';
  showNotice('', '');
}

function renderAdsList(ads) {
  const wrap = $('adsList');
  wrap.innerHTML = '';
  if (!ads || !ads.length) {
    wrap.innerHTML = `<div class="row"><div class="rowMeta">No ads yet.</div></div>`;
    return;
  }
  for (const a of ads) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `
      <div class="rowLeft">
        <div class="rowTitle">${escapeHtml(a.title || a.id || '')}${a.active ? ' (active)' : ''}</div>
        <div class="rowMeta">${escapeHtml(a.id || '')} • ${escapeHtml(a.targeting_mode || 'global')} ${formatCountries(a.target_countries)}</div>
      </div>
      <div class="rowRight">
        <button class="btn btnGhost" data-action="load">Load</button>
      </div>
    `;
    row.querySelector('[data-action="load"]').addEventListener('click', () => {
      fillAdForm(a);
      showNotice('ok', 'Loaded ad into form.');
    });
    wrap.appendChild(row);
  }
}

function renderUpdatesList(rules) {
  const wrap = $('updatesList');
  wrap.innerHTML = '';
  if (!rules || !rules.length) {
    wrap.innerHTML = `<div class="row"><div class="rowMeta">No update rules yet.</div></div>`;
    return;
  }
  for (const r of rules) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `
      <div class="rowLeft">
        <div class="rowTitle">${escapeHtml(r.title || '')} ${r.enabled ? '' : '(disabled)'}</div>
        <div class="rowMeta">id=${escapeHtml(String(r.id))} • v=${escapeHtml(r.version)} • ${escapeHtml(r.targeting_mode || 'global')} ${formatCountries(r.target_countries)}</div>
      </div>
      <div class="rowRight">
        <button class="btn btnGhost" data-action="edit">Edit</button>
        <button class="btn btnDanger" data-action="delete">Delete</button>
      </div>
    `;
    row.querySelector('[data-action="edit"]').addEventListener('click', () => {
      fillUpdateForm(r);
      showNotice('ok', 'Loaded update rule into form (edit mode).');
    });
    row.querySelector('[data-action="delete"]').addEventListener('click', async () => {
      if (!confirm(`Delete update rule id=${r.id}?`)) return;
      try {
        await api(`/admin/updates?id=${encodeURIComponent(r.id)}`, { method: 'DELETE' });
        showNotice('ok', 'Deleted.');
        await refreshUpdates();
      } catch (e) {
        showNotice('err', String(e.message || e));
      }
    });
    wrap.appendChild(row);
  }
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function formatCountries(arr) {
  if (!Array.isArray(arr) || !arr.length) return '';
  return `(${arr.join(', ')})`;
}

function fillAdForm(a) {
  $('ad_id').value = a?.id || '';
  $('ad_label').value = a?.label || 'Promotion';
  $('ad_title').value = a?.title || '';
  $('ad_text').value = a?.text || '';
  $('ad_click_url').value = a?.click_url || '';
  $('ad_image_url').value = a?.image_url || '';
  $('ad_targeting_mode').value = a?.targeting_mode || 'global';
  $('ad_target_countries').value = Array.isArray(a?.target_countries) ? a.target_countries.join(', ') : '';
}

function readAdForm() {
  return {
    id: $('ad_id').value.trim(),
    label: $('ad_label').value.trim() || 'Promotion',
    title: $('ad_title').value.trim(),
    text: $('ad_text').value.trim(),
    click_url: $('ad_click_url').value.trim(),
    image_url: $('ad_image_url').value.trim() || null,
    targeting_mode: $('ad_targeting_mode').value,
    target_countries: parseCountries($('ad_target_countries').value)
  };
}

function fillUpdateForm(r) {
  // store edit id in dataset
  $('tab-updates').dataset.editId = r?.id ? String(r.id) : '';
  $('up_version').value = r?.version || '';
  $('up_enabled').value = r?.enabled === false ? 'false' : 'true';
  $('up_title').value = r?.title || '';
  $('up_text').value = r?.text || '';
  $('up_click_url').value = r?.click_url || '';
  $('up_label').value = r?.label || 'Update';
  $('up_targeting_mode').value = r?.targeting_mode || 'global';
  $('up_target_countries').value = Array.isArray(r?.target_countries) ? r.target_countries.join(', ') : '';
}

function clearUpdateForm() {
  $('tab-updates').dataset.editId = '';
  $('up_version').value = '';
  $('up_enabled').value = 'true';
  $('up_title').value = '';
  $('up_text').value = '';
  $('up_click_url').value = '';
  $('up_label').value = 'Update';
  $('up_targeting_mode').value = 'global';
  $('up_target_countries').value = '';
}

function readUpdateForm() {
  const editId = $('tab-updates').dataset.editId;
  return {
    id: editId ? Number(editId) : undefined,
    version: $('up_version').value.trim(),
    enabled: $('up_enabled').value === 'true',
    title: $('up_title').value.trim(),
    text: $('up_text').value.trim(),
    click_url: $('up_click_url').value.trim() || null,
    label: $('up_label').value.trim() || 'Update',
    targeting_mode: $('up_targeting_mode').value,
    target_countries: parseCountries($('up_target_countries').value)
  };
}

async function refreshAds() {
  const data = await api('/admin/ad', { method: 'GET' });
  fillAdForm(data.active_ad || {});
  renderAdsList(data.ads || []);
}

async function refreshUpdates() {
  const data = await api('/admin/updates', { method: 'GET' });
  renderUpdatesList(data.updates || []);
}

async function refreshInsights() {
  const granularity = $('in_granularity').value;
  const days = $('in_days').value;
  const country = $('in_country').value.trim().toUpperCase();
  const eventType = $('in_event_type').value.trim();
  const refType = $('in_ref_type').value.trim();
  const refId = $('in_ref_id').value.trim();

  const qs = new URLSearchParams();
  qs.set('granularity', granularity);
  qs.set('days', String(days || 30));
  if (country) qs.set('country', country);
  if (eventType) qs.set('event_type', eventType);
  if (refType) qs.set('ref_type', refType);
  if (refId) qs.set('ref_id', refId);

  const data = await api(`/admin/insights?${qs.toString()}`, { method: 'GET' });
  $('insightsTotals').textContent = JSON.stringify(data.totals || [], null, 2);
  $('insightsRows').textContent = JSON.stringify(data.rows || [], null, 2);
}

function wire() {
  // token
  $('token').value = getToken();
  $('saveToken').addEventListener('click', async () => {
    setToken($('token').value);
    showNotice('ok', 'Token saved for this session.');
    try {
      await refreshAds();
      await refreshUpdates();
    } catch (e) {
      showNotice('err', String(e.message || e));
    }
  });
  $('clearToken').addEventListener('click', () => {
    setToken('');
    $('token').value = '';
    showNotice('ok', 'Token cleared.');
  });

  // tabs
  for (const btn of document.querySelectorAll('.tab')) {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  }

  // ads
  $('adRefresh').addEventListener('click', async () => {
    try {
      await refreshAds();
      showNotice('ok', 'Refreshed.');
    } catch (e) {
      showNotice('err', String(e.message || e));
    }
  });
  $('adDeactivate').addEventListener('click', async () => {
    if (!confirm('Deactivate the active ad?')) return;
    try {
      await api('/admin/ad', { method: 'DELETE' });
      await refreshAds();
      showNotice('ok', 'Deactivated.');
    } catch (e) {
      showNotice('err', String(e.message || e));
    }
  });
  $('adSave').addEventListener('click', async () => {
    try {
      const payload = readAdForm();
      await api('/admin/ad', { method: 'PUT', body: JSON.stringify(payload) });
      await refreshAds();
      showNotice('ok', 'Saved as active.');
    } catch (e) {
      showNotice('err', String(e.message || e));
    }
  });

  // updates
  $('upRefresh').addEventListener('click', async () => {
    try {
      await refreshUpdates();
      showNotice('ok', 'Refreshed.');
    } catch (e) {
      showNotice('err', String(e.message || e));
    }
  });

  $('upCreate').addEventListener('click', async () => {
    try {
      const payload = readUpdateForm();
      if (payload.id) {
        await api('/admin/updates', { method: 'PUT', body: JSON.stringify(payload) });
        showNotice('ok', 'Updated.');
      } else {
        const out = await api('/admin/updates', { method: 'POST', body: JSON.stringify(payload) });
        showNotice('ok', `Created (id=${out.id}).`);
      }
      clearUpdateForm();
      await refreshUpdates();
    } catch (e) {
      showNotice('err', String(e.message || e));
    }
  });

  // insights
  $('inRefresh').addEventListener('click', async () => {
    try {
      await refreshInsights();
      showNotice('ok', 'Loaded.');
    } catch (e) {
      showNotice('err', String(e.message || e));
    }
  });

  // initial attempt if token already present
  if (getToken()) {
    Promise.all([refreshAds(), refreshUpdates()])
      .then(() => showNotice('ok', 'Loaded.'))
      .catch((e) => showNotice('err', String(e.message || e)));
  } else {
    showNotice('err', 'Enter the admin token to load data.');
  }
}

wire();

