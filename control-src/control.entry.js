// Production-built entry for OneTV Control UI.
// Built output is deployed to: /_/control/control.js
// Requirements: no eval, no new Function, no HMR, no dev runtime.

import { ImageCropEditor } from './ImageCropEditor.js';

function $(id) { return document.getElementById(id); }

function fmtNumber(n) {
  const v = Number(n || 0);
  if (!Number.isFinite(v)) return '0';
  return v.toLocaleString(undefined);
}

function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

function toast(kind, title, text, timeoutMs = 2800) {
  let host = $('toastHost');
  if (!host) {
    // Some deployments accidentally load the control bundle into a page missing the toast host.
    // Make toasts resilient by creating the host on-demand.
    try {
      host = document.createElement('div');
      host.id = 'toastHost';
      host.className = 'toastHost';
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    } catch (_) {
      // If we can’t create the host, at least fall back to an alert so the admin gets feedback.
      try { alert(`${title || 'Notice'}\n\n${text || ''}`); } catch (_) {}
      return;
    }
  }
  const el = document.createElement('div');
  el.className = `toast ${kind === 'ok' ? 'ok' : 'err'}`;
  el.innerHTML = `<div class="toastTitle"></div><div class="toastText"></div>`;
  el.querySelector('.toastTitle').textContent = title || (kind === 'ok' ? 'Saved' : 'Something went wrong');
  el.querySelector('.toastText').textContent = text || '';
  host.appendChild(el);
  setTimeout(() => { try { el.remove(); } catch (_) {} }, timeoutMs);
}

async function apiJson(path, opts = {}) {
  // #region agent log
  try {
    if (String(path) === '/admin/updates') {
      fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'control.entry.js:apiJson',message:'apiJson(/admin/updates) start',data:{method:String(opts?.method||'GET')},timestamp:Date.now(),sessionId:'debug-session',runId:'updates-502-pre',hypothesisId:'H_UI_1'})}).catch(()=>{});
    }
  } catch (_) {}
  // #endregion
  const res = await fetch(path, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
      'Cache-Control': 'no-store'
    },
    redirect: 'follow'
  });
  const txt = await res.text();
  let body = {};
  try { body = txt ? JSON.parse(txt) : {}; } catch (_) {}
  // #region agent log
  try {
    if (String(path) === '/admin/updates') {
      fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'control.entry.js:apiJson',message:'apiJson(/admin/updates) response',data:{status:res.status,ok:res.ok,error:String(body?.error||''),txtLen:(txt||'').length},timestamp:Date.now(),sessionId:'debug-session',runId:'updates-502-pre',hypothesisId:'H_UI_2'})}).catch(()=>{});
    }
  } catch (_) {}
  // #endregion
  if (!res.ok) {
    const err = body?.error || `http_${res.status}`;
    const e = new Error(err);
    e.status = res.status;
    e.body = body;
    throw e;
  }
  return body;
}

function gotoLogin() {
  window.location.href = '/_/control/login.html';
}

function showApp() {
  try {
    document.body.classList.remove('boot');
    const shell = document.querySelector('.shell');
    if (shell) shell.hidden = false;
    const bs = document.getElementById('bootScreen');
    if (bs) bs.style.display = 'none';
  } catch (_) {}
}

async function assertAuthed() {
  // Forces a real request; server redirects to login if unauthenticated.
  try {
    await fetch('/admin/state', { method: 'GET', headers: { Accept: 'application/json', 'Cache-Control': 'no-store' } })
      .then(async (r) => {
        if (r.status === 401) throw new Error('unauthorized');
        if (!r.ok) throw new Error('unhealthy');
        return r;
      });
  } catch (_) {
    gotoLogin();
    throw _;
  }
}

function setActiveNav(route) {
  for (const a of document.querySelectorAll('.navItem')) {
    a.classList.toggle('isActive', a.dataset.route === route);
  }
}

function setTopbar(route) {
  const t = $('pageTitle');
  const s = $('pageSub');
  const map = {
    dashboard: ['Dashboard', 'Today at a glance'],
    ads: ['Ads', 'Manage the active promotion'],
    updates: ['Updates', 'Manage update prompts'],
    // insights/system removed from UI
  };
  const v = map[route] || map.dashboard;
  t.textContent = v[0];
  s.textContent = v[1];
  
  // Hide topbar controls on dashboard (it has its own inline controls)
  const topbarRight = document.querySelector('.topbarRight');
  if (topbarRight) {
    topbarRight.style.display = route === 'dashboard' ? 'none' : 'flex';
  }
}

function routeFromHash() {
  const h = String(window.location.hash || '');
  const m = /^#\/([a-z-]+)$/.exec(h);
  const r = m ? m[1] : 'dashboard';
  if (!['dashboard', 'ads', 'updates'].includes(r)) return 'dashboard';
  return r;
}

function createEl(tag, cls) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  return el;
}

function setRouteBusy(root, isBusy) {
  try {
    if (!root) return;
    root.style.position = root.style.position || 'relative';
    let bar = root.querySelector('[data-route-busy="1"]');
    if (!bar) {
      bar = document.createElement('div');
      bar.setAttribute('data-route-busy', '1');
      bar.style.cssText = [
        'position:absolute',
        'left:0',
        'top:0',
        'right:0',
        'height:2px',
        'border-radius:999px',
        'overflow:hidden',
        'pointer-events:none',
        'opacity:0',
        'transition:opacity .15s ease'
      ].join(';');
      const inner = document.createElement('div');
      inner.style.cssText = [
        'height:100%',
        'width:40%',
        'background:linear-gradient(90deg, transparent, rgba(245,197,24,.95), transparent)',
        'transform:translateX(-60%)',
        'animation:routeBusySlide 1.1s ease-in-out infinite'
      ].join(';');
      bar.appendChild(inner);
      root.prepend(bar);
      if (!document.getElementById('routeBusyKeyframes')) {
        const st = document.createElement('style');
        st.id = 'routeBusyKeyframes';
        st.textContent = `@keyframes routeBusySlide {0%{transform:translateX(-60%)}50%{transform:translateX(160%)}100%{transform:translateX(160%)}}`;
        document.head.appendChild(st);
      }
    }
    bar.style.opacity = isBusy ? '1' : '0';
    root.setAttribute('aria-busy', isBusy ? 'true' : 'false');
  } catch (_) {}
}

function card(title, sub) {
  const c = createEl('div', 'card');
  const head = createEl('div', 'cardHeader');
  const left = createEl('div');
  const tt = createEl('div', 'cardTitle');
  tt.textContent = title;
  left.appendChild(tt);
  if (sub) {
    const ss = createEl('div', 'cardSub');
    ss.textContent = sub;
    left.appendChild(ss);
  }
  head.appendChild(left);
  c.appendChild(head);
  return c;
}

function kpiCard(label, valueStr, trend) {
  const c = createEl('div', 'card kpi');
  c.style.cssText = 'padding:32px; display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:160px; text-align:center; position:relative;';
  
  // Small muted title at top
  const tt = createEl('div');
  tt.textContent = label;
  tt.style.cssText = 'font-size:13px; font-weight:500; color:rgba(255,255,255,0.5); letter-spacing:0.03em; text-transform:uppercase;';
  c.appendChild(tt);

  // Huge centered value
  const val = createEl('div');
  val.textContent = valueStr;
  val.style.cssText = 'font-size:64px; font-weight:700; line-height:1; color:#fff; letter-spacing:-0.03em;';
  val.dataset.kpiValue = '1';
  c.appendChild(val);
  
  // Add info/trend badge in bottom-right corner
  if (trend && trend.kind !== 'none' && trend.text) {
    const badge = createEl('div');
    badge.textContent = trend.text;
    badge.style.cssText = 'position:absolute; bottom:14px; right:14px; font-size:10px; font-weight:500; padding:5px 10px; border-radius:8px; letter-spacing:0.01em; white-space:nowrap;';
    
    if (trend.kind === 'flat') {
      badge.style.background = 'rgba(255, 255, 255, 0.06)';
      badge.style.color = 'rgba(255,255,255,0.4)';
      badge.style.fontWeight = '400';
    } else if (trend.kind === 'up') {
      badge.style.background = 'rgba(74, 222, 128, 0.15)';
      badge.style.color = '#4ade80';
      badge.style.fontWeight = '600';
    } else if (trend.kind === 'down') {
      badge.style.background = 'rgba(248, 113, 113, 0.15)';
      badge.style.color = '#f87171';
      badge.style.fontWeight = '600';
    }
    
    c.appendChild(badge);
  }
  
  return c;
}

function trendFrom(today, prev) {
  const a = Number(today || 0);
  const b = Number(prev || 0);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return { kind: 'none' };
  if (b === 0 && a === 0) return { kind: 'none' }; // No data to compare
  if (b === 0 && a > 0) return { kind: 'up', text: '↑ new' };
  const pct = ((a - b) / Math.max(1, b)) * 100;
  const r = Math.round(pct);
  if (r > 0) return { kind: 'up', text: `↑ ${r}%` };
  if (r < 0) return { kind: 'down', text: `↓ ${Math.abs(r)}%` };
  return { kind: 'flat', text: '0%' };
}

function svgEl(name) {
  return document.createElementNS('http://www.w3.org/2000/svg', name);
}

function renderLineChart(container, points, { stroke = '#4f8cff' } = {}) {
  container.innerHTML = '';
  // Prefer theme accent if present
  try {
    const css = getComputedStyle(document.documentElement);
    const v = String(css.getPropertyValue('--primary') || '').trim();
    if (v) stroke = v;
  } catch (_) {}
  
  const w = container.clientWidth || 640;
  const h = container.clientHeight || 220;
  const padLeft = 50;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 40;
  
  const svg = svgEl('svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '100%');
  svg.style.overflow = 'visible';

  const vals = points.map(p => Number(p.y || 0));
  const max = Math.max(1, ...vals);
  const min = 0; // Always start from 0 for counts
  
  const chartWidth = w - padLeft - padRight;
  const chartHeight = h - padTop - padBottom;
  
  const scaleX = (i) => padLeft + (points.length <= 1 ? 0 : (i / (points.length - 1)) * chartWidth);
  const scaleY = (v) => padTop + chartHeight - ((v - min) / (max - min || 1)) * chartHeight;

  // Horizontal grid lines + Y-axis labels
  // Smart tick calculation based on data range
  const range = max - min;
  let numYTicks = 5;
  let tickValues = [];
  
  if (range <= 5) {
    // For small ranges (0-5), show only integer ticks
    numYTicks = Math.ceil(range);
    for (let i = 0; i <= numYTicks; i++) {
      tickValues.push(min + i);
    }
  } else if (range <= 10) {
    // For 6-10 range, show every 2
    const step = 2;
    for (let v = min; v <= max; v += step) {
      tickValues.push(v);
    }
    if (!tickValues.includes(max)) tickValues.push(max);
  } else {
    // For larger ranges, calculate nice intervals
    const step = Math.ceil(range / 5);
    for (let v = min; v <= max; v += step) {
      tickValues.push(v);
    }
    if (!tickValues.includes(max)) tickValues.push(max);
  }
  
  for (const val of tickValues) {
    const y = scaleY(val);
    
    // Grid line
    const gridLine = svgEl('line');
    gridLine.setAttribute('x1', String(padLeft));
    gridLine.setAttribute('y1', String(y));
    gridLine.setAttribute('x2', String(w - padRight));
    gridLine.setAttribute('y2', String(y));
    gridLine.setAttribute('stroke', val === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.08)');
    gridLine.setAttribute('stroke-width', '1');
    svg.appendChild(gridLine);
    
    // Y-axis label
    const label = svgEl('text');
    label.setAttribute('x', String(padLeft - 10));
    label.setAttribute('y', String(y + 4));
    label.setAttribute('text-anchor', 'end');
    label.setAttribute('fill', 'rgba(255,255,255,0.5)');
    label.setAttribute('font-size', '11');
    label.textContent = String(Math.round(val));
    svg.appendChild(label);
  }

  // X-axis date labels (show every 7th day for 30-day view, or smart spacing)
  const labelInterval = Math.max(1, Math.floor(points.length / 5));
  for (let i = 0; i < points.length; i += labelInterval) {
    const x = scaleX(i);
    const dateStr = points[i].x || '';
    const dateObj = new Date(dateStr);
    const formatted = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    
    // Tick mark
    const tick = svgEl('line');
    tick.setAttribute('x1', String(x));
    tick.setAttribute('y1', String(padTop + chartHeight));
    tick.setAttribute('x2', String(x));
    tick.setAttribute('y2', String(padTop + chartHeight + 5));
    tick.setAttribute('stroke', 'rgba(255,255,255,0.3)');
    tick.setAttribute('stroke-width', '1');
    svg.appendChild(tick);
    
    // Date label
    const label = svgEl('text');
    label.setAttribute('x', String(x));
    label.setAttribute('y', String(padTop + chartHeight + 20));
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('fill', 'rgba(255,255,255,0.5)');
    label.setAttribute('font-size', '11');
    label.textContent = formatted;
    svg.appendChild(label);
  }

  // Draw line path
  let d = '';
  for (let i = 0; i < points.length; i++) {
    const x = scaleX(i);
    const y = scaleY(vals[i]);
    d += (i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
  }

  const path = svgEl('path');
  path.setAttribute('d', d);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', stroke);
  path.setAttribute('stroke-width', '2.5');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(path);

  // Data point markers with hover
  const tooltip = createEl('div');
  tooltip.style.cssText = 'position:absolute; background:rgba(0,0,0,0.9); color:#fff; padding:8px 12px; border-radius:6px; font-size:12px; pointer-events:none; opacity:0; transition:opacity 0.2s; z-index:100; white-space:nowrap;';
  container.style.position = 'relative';
  container.appendChild(tooltip);
  
  for (let i = 0; i < points.length; i++) {
    const x = scaleX(i);
    const y = scaleY(vals[i]);
    
    const dot = svgEl('circle');
    dot.setAttribute('cx', String(x));
    dot.setAttribute('cy', String(y));
    dot.setAttribute('r', vals[i] > 0 ? '4' : '2');
    dot.setAttribute('fill', stroke);
    dot.setAttribute('opacity', vals[i] > 0 ? '1' : '0.3');
    dot.style.cursor = 'pointer';
    
    // Hover interaction
    dot.addEventListener('mouseenter', (e) => {
      const dateStr = points[i].x || '';
      const dateObj = new Date(dateStr);
      const formatted = dateObj.toLocaleDateString('en-US', { 
        weekday: 'short',
        month: 'short', 
        day: 'numeric', 
        year: 'numeric' 
      });
      
      // Calculate change from previous day
      let changeHtml = '';
      if (i > 0 && vals[i-1] !== undefined) {
        const diff = vals[i] - vals[i-1];
        const diffPercent = vals[i-1] > 0 ? ((diff / vals[i-1]) * 100).toFixed(1) : 'N/A';
        const arrow = diff > 0 ? '↑' : diff < 0 ? '↓' : '→';
        const color = diff > 0 ? '#4ade80' : diff < 0 ? '#f87171' : '#9ca3af';
        changeHtml = `<div style="color:${color}; margin-top:4px; font-size:11px;">${arrow} ${diff >= 0 ? '+' : ''}${diff} (${diffPercent}% vs prev day)</div>`;
      }
      
      tooltip.innerHTML = `<div style="font-weight:600; margin-bottom:4px;">${formatted}</div><div style="font-size:14px; color:#fbbf24;">Value: ${vals[i]}</div>${changeHtml}`;
      tooltip.style.opacity = '1';
      dot.setAttribute('r', '6');
    });
    
    dot.addEventListener('mousemove', (e) => {
      const rect = container.getBoundingClientRect();
      const tooltipRect = tooltip.getBoundingClientRect();
      
      // Calculate desired position (right of cursor, slightly above)
      let left = e.clientX - rect.left + 15;
      let top = e.clientY - rect.top - 10;
      
      // Check right edge overflow - show on left instead
      if (left + tooltipRect.width > rect.width) {
        left = e.clientX - rect.left - tooltipRect.width - 15;
      }
      
      // Check bottom edge overflow - show above instead
      if (top + tooltipRect.height > rect.height) {
        top = e.clientY - rect.top - tooltipRect.height - 15;
      }
      
      // Ensure minimum boundaries
      left = Math.max(5, Math.min(left, rect.width - tooltipRect.width - 5));
      top = Math.max(5, Math.min(top, rect.height - tooltipRect.height - 5));
      
      tooltip.style.left = left + 'px';
      tooltip.style.top = top + 'px';
    });
    
    dot.addEventListener('mouseleave', () => {
      tooltip.style.opacity = '0';
      dot.setAttribute('r', vals[i] > 0 ? '4' : '2');
    });
    
    svg.appendChild(dot);
  }

  container.appendChild(svg);
}

// Render circular gauge chart (for CTR, percentages, etc.)
function renderGaugeChart(container, percentage, { clicks = 0, impressions = 0 } = {}) {
  container.innerHTML = '';
  const pct = Math.max(0, Math.min(100, Number(percentage) || 0));
  
  // Fixed size for consistency (200x200 circle)
  const size = 200;
  const centerX = size / 2;
  const centerY = size / 2;
  const radius = 70; // Fixed radius for clean proportions
  const strokeWidth = 16; // Fixed stroke width
  
  const wrapper = createEl('div');
  wrapper.style.cssText = 'display:flex; flex-direction:column; align-items:center; justify-content:center; padding:40px 20px;';
  
  const svg = svgEl('svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.style.cssText = 'display:block;';
  
  // Background circle
  const bgCircle = svgEl('circle');
  bgCircle.setAttribute('cx', String(centerX));
  bgCircle.setAttribute('cy', String(centerY));
  bgCircle.setAttribute('r', String(radius));
  bgCircle.setAttribute('fill', 'none');
  bgCircle.setAttribute('stroke', 'rgba(255,255,255,0.06)');
  bgCircle.setAttribute('stroke-width', String(strokeWidth));
  svg.appendChild(bgCircle);
  
  // Progress circle
  const circumference = 2 * Math.PI * radius;
  const progressCircle = svgEl('circle');
  progressCircle.setAttribute('cx', String(centerX));
  progressCircle.setAttribute('cy', String(centerY));
  progressCircle.setAttribute('r', String(radius));
  progressCircle.setAttribute('fill', 'none');
  progressCircle.setAttribute('stroke', '#f5c518');
  progressCircle.setAttribute('stroke-width', String(strokeWidth));
  progressCircle.setAttribute('stroke-linecap', 'round');
  progressCircle.setAttribute('stroke-dasharray', String(circumference));
  progressCircle.setAttribute('stroke-dashoffset', String(circumference * (1 - pct / 100)));
  progressCircle.setAttribute('transform', `rotate(-90 ${centerX} ${centerY})`);
  svg.appendChild(progressCircle);
  
  // Center text - percentage only
  const pctText = svgEl('text');
  pctText.setAttribute('x', String(centerX));
  pctText.setAttribute('y', String(centerY));
  pctText.setAttribute('text-anchor', 'middle');
  pctText.setAttribute('dominant-baseline', 'middle');
  pctText.setAttribute('fill', '#f5c518');
  pctText.setAttribute('font-size', '42');
  pctText.setAttribute('font-weight', '700');
  pctText.textContent = `${pct.toFixed(1)}%`;
  svg.appendChild(pctText);
  
  wrapper.appendChild(svg);
  
  // Stats below the circle
  const stats = createEl('div');
  stats.style.cssText = 'margin-top:24px; text-align:center;';
  
  const statsRow = createEl('div');
  statsRow.style.cssText = 'display:flex; align-items:center; justify-content:center; gap:16px;';
  
  const clicksStat = createEl('div');
  clicksStat.style.cssText = 'display:flex; flex-direction:column; align-items:center;';
  clicksStat.innerHTML = `
    <div style="font-size:20px; font-weight:700; color:var(--text);">${fmtNumber(clicks)}</div>
    <div style="font-size:12px; color:var(--muted); margin-top:2px;">Clicks</div>
  `;
  statsRow.appendChild(clicksStat);
  
  const divider = createEl('div');
  divider.style.cssText = 'width:1px; height:32px; background:var(--stroke);';
  statsRow.appendChild(divider);
  
  const impressionsStat = createEl('div');
  impressionsStat.style.cssText = 'display:flex; flex-direction:column; align-items:center;';
  impressionsStat.innerHTML = `
    <div style="font-size:20px; font-weight:700; color:var(--text);">${fmtNumber(impressions)}</div>
    <div style="font-size:12px; color:var(--muted); margin-top:2px;">Impressions</div>
  `;
  statsRow.appendChild(impressionsStat);
  
  stats.appendChild(statsRow);
  wrapper.appendChild(stats);
  
  container.appendChild(wrapper);
}

function renderBarChart(container, items) {
  container.innerHTML = '';
  if (!items || items.length === 0) {
    const msg = createEl('div');
    msg.style.cssText = 'padding:40px; text-align:center; color:var(--muted); font-size:14px;';
    msg.textContent = 'No data yet';
    container.appendChild(msg);
    return;
  }
  
  const w = container.clientWidth || 640;
  const h = container.clientHeight || 220;
  const pad = 24;
  const bottomPad = 50; // Extra space for labels
  const svg = svgEl('svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '100%');

  const vals = items.map(i => Number(i.value || 0));
  const max = Math.max(1, ...vals);
  const n = Math.max(1, items.length);
  
  // Fixed bar width with maximum constraints
  const maxBarW = 80; // Maximum bar width
  const minBarW = 40; // Minimum bar width
  const gap = 16;
  const totalBarSpace = Math.min(maxBarW, Math.max(minBarW, (w - pad * 2 - gap * (n - 1)) / n));
  const totalWidth = n * totalBarSpace + (n - 1) * gap;
  const startX = (w - totalWidth) / 2; // Center the bars

  const axis = svgEl('path');
  axis.setAttribute('d', `M ${pad} ${h - bottomPad} H ${w - pad}`);
  axis.setAttribute('stroke', 'rgba(255,255,255,0.14)');
  axis.setAttribute('stroke-width', '1');
  svg.appendChild(axis);

  for (let i = 0; i < items.length; i++) {
    const v = Number(items[i].value || 0);
    const bh = (v / max) * (h - pad - bottomPad); // Keep original bar height
    const x = startX + i * (totalBarSpace + gap);
    const y = (h - bottomPad) - bh;
    
    const rect = svgEl('rect');
    rect.setAttribute('x', String(x));
    rect.setAttribute('y', String(y));
    rect.setAttribute('width', String(totalBarSpace));
    rect.setAttribute('height', String(bh));
    rect.setAttribute('rx', '6');
    
    // Theme accent
    let fill = 'rgba(245, 197, 24, 0.6)'; // Yellow theme
    let stroke = 'rgba(245, 197, 24, 1)';
    try {
      const css = getComputedStyle(document.documentElement);
      const primaryVal = String(css.getPropertyValue('--primary') || '').trim();
      if (primaryVal) {
        stroke = primaryVal;
        fill = primaryVal + '99'; // Add alpha for semi-transparent fill
      }
    } catch (_) {}
    rect.setAttribute('fill', fill);
    rect.setAttribute('stroke', stroke);
    rect.setAttribute('stroke-width', '2');
    svg.appendChild(rect);
    
    // Value label on top of bar
    if (bh > 20) {
      const valText = svgEl('text');
      valText.setAttribute('x', String(x + totalBarSpace / 2));
      valText.setAttribute('y', String(y - 6));
      valText.setAttribute('text-anchor', 'middle');
      valText.setAttribute('fill', '#f5c518');
      valText.setAttribute('font-size', '13');
      valText.setAttribute('font-weight', '700');
      valText.textContent = fmtNumber(v);
      svg.appendChild(valText);
    }
    
    // Label below bar (with flag emoji if present)
    const label = svgEl('text');
    label.setAttribute('x', String(x + totalBarSpace / 2));
    label.setAttribute('y', String(h - bottomPad + 18));
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('fill', 'var(--muted, #aaa)');
    label.setAttribute('font-size', '12');
    label.setAttribute('font-weight', '600');
    const labelText = String(items[i].label || '');
    label.textContent = labelText;
    svg.appendChild(label);
    
    // Percentage below label (if total provided)
    if (items[i].percent !== undefined) {
      const pctText = svgEl('text');
      pctText.setAttribute('x', String(x + totalBarSpace / 2));
      pctText.setAttribute('y', String(h - bottomPad + 32));
      pctText.setAttribute('text-anchor', 'middle');
      pctText.setAttribute('fill', 'var(--muted2, #888)');
      pctText.setAttribute('font-size', '11');
      pctText.setAttribute('font-weight', '600');
      pctText.textContent = `${items[i].percent}%`;
      svg.appendChild(pctText);
    }
  }

  container.appendChild(svg);
}

// Get country flag emoji from country code
function getCountryFlag(code) {
  if (!code || code === 'ZZ' || code.length !== 2) return '🌍';
  const codePoints = code.toUpperCase().split('').map(char => 127397 + char.charCodeAt());
  return String.fromCodePoint(...codePoints);
}

// Country code to name mapping
const COUNTRY_NAMES = {
  'US': 'United States', 'CA': 'Canada', 'GB': 'United Kingdom', 'AU': 'Australia', 'DE': 'Germany',
  'FR': 'France', 'IT': 'Italy', 'ES': 'Spain', 'NL': 'Netherlands', 'SE': 'Sweden', 'NO': 'Norway',
  'DK': 'Denmark', 'FI': 'Finland', 'PL': 'Poland', 'RU': 'Russia', 'BR': 'Brazil', 'MX': 'Mexico',
  'AR': 'Argentina', 'CL': 'Chile', 'CO': 'Colombia', 'IN': 'India', 'JP': 'Japan', 'KR': 'South Korea',
  'CN': 'China', 'SG': 'Singapore', 'MY': 'Malaysia', 'TH': 'Thailand', 'VN': 'Vietnam', 'PH': 'Philippines',
  'ID': 'Indonesia', 'TR': 'Turkey', 'SA': 'Saudi Arabia', 'AE': 'UAE', 'IL': 'Israel', 'EG': 'Egypt',
  'ZA': 'South Africa', 'NG': 'Nigeria', 'KE': 'Kenya', 'MA': 'Morocco', 'DZ': 'Algeria', 'TN': 'Tunisia',
  'PT': 'Portugal', 'GR': 'Greece', 'CH': 'Switzerland', 'AT': 'Austria', 'BE': 'Belgium', 'CZ': 'Czech Republic',
  'HU': 'Hungary', 'RO': 'Romania', 'BG': 'Bulgaria', 'HR': 'Croatia', 'RS': 'Serbia', 'UA': 'Ukraine',
  'NZ': 'New Zealand', 'IE': 'Ireland', 'LT': 'Lithuania', 'LV': 'Latvia', 'EE': 'Estonia', 'SK': 'Slovakia',
  'SI': 'Slovenia', 'IS': 'Iceland', 'LU': 'Luxembourg', 'MT': 'Malta', 'CY': 'Cyprus', 'ZZ': 'Unknown'
};

// Render country performance chart with bars showing impressions and clicks
function renderCountryPerformanceChart(container, items, { showAll = false, limit = 5 } = {}) {
  container.innerHTML = '';
  if (!items || items.length === 0) {
    const msg = createEl('div');
    msg.style.cssText = 'padding:40px; text-align:center; color:var(--muted); font-size:14px;';
    msg.textContent = 'No ad performance data yet';
    container.appendChild(msg);
    return;
  }
  
  const displayItems = showAll ? items : items.slice(0, limit);
  const maxTotal = Math.max(...items.map(i => i.total), 1);
  
  const chartWrap = createEl('div');
  chartWrap.style.cssText = 'padding:16px;';
  
  for (const item of displayItems) {
    const row = createEl('div');
    row.style.cssText = 'margin-bottom:20px;';
    
    // Country name and flag
    const header = createEl('div');
    header.style.cssText = 'display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;';
    
    const countryInfo = createEl('div');
    countryInfo.style.cssText = 'display:flex; align-items:center; gap:8px;';
    const countryCode = item.label || '';
    const countryName = COUNTRY_NAMES[countryCode] || countryCode || 'Unknown';
    countryInfo.innerHTML = `<span style="font-size:16px;">${getCountryFlag(countryCode)}</span><span style="font-size:14px; font-weight:600;">${countryName}</span>`;
    header.appendChild(countryInfo);
    
    const stats = createEl('div');
    stats.style.cssText = 'display:flex; align-items:center; gap:16px; font-size:13px;';
    stats.innerHTML = `
      <span style="color:var(--text);"><strong>${fmtNumber(item.impressions)}</strong> <span style="color:var(--muted);">impressions</span></span>
      <span style="color:var(--primary);"><strong>${fmtNumber(item.clicks)}</strong> <span style="color:var(--muted);">clicks</span></span>
    `;
    header.appendChild(stats);
    row.appendChild(header);
    
    // Stacked bar
    const barContainer = createEl('div');
    barContainer.style.cssText = 'position:relative; height:32px; background:rgba(255,255,255,0.04); border-radius:6px; overflow:hidden;';
    
    const totalWidth = (item.total / maxTotal) * 100;
    const impressionsWidth = item.impressions > 0 ? (item.impressions / item.total) * 100 : 0;
    const clicksWidth = item.clicks > 0 ? (item.clicks / item.total) * 100 : 0;
    
    // Impressions bar (lighter yellow)
    const impressionsBar = createEl('div');
    impressionsBar.style.cssText = `position:absolute; left:0; top:0; height:100%; width:${totalWidth}%; background:rgba(245,197,24,0.3); border-radius:6px;`;
    barContainer.appendChild(impressionsBar);
    
    // Clicks bar (bright yellow, overlaid)
    if (item.clicks > 0) {
      const clicksBar = createEl('div');
      clicksBar.style.cssText = `position:absolute; left:0; top:0; height:100%; width:${(item.clicks / maxTotal) * 100}%; background:#f5c518; border-radius:6px;`;
      barContainer.appendChild(clicksBar);
    }
    
    row.appendChild(barContainer);
    chartWrap.appendChild(row);
  }
  
  container.appendChild(chartWrap);
  
  // "See more" button if there are more countries
  if (!showAll && items.length > limit) {
    const btnWrap = createEl('div');
    btnWrap.style.cssText = 'padding:0 16px 16px; display:flex; justify-content:center;';
    
    const btn = createEl('button', 'btn btnGhost');
    btn.textContent = `See all ${items.length} countries`;
    btn.style.cssText = 'font-size:13px; padding:10px 20px;';
    btn.addEventListener('click', () => {
      openDrawer('Ad Performance — All Countries', (body) => {
        body.style.padding = '0';
        body.style.maxHeight = '70vh';
        body.style.overflowY = 'auto';
        const allContainer = createEl('div');
        allContainer.style.cssText = 'padding:16px;';
        renderCountryPerformanceChart(allContainer, items, { showAll: true });
        body.appendChild(allContainer);
      });
    });
    btnWrap.appendChild(btn);
    container.appendChild(btnWrap);
  }
}

// Render a clean data table for country/regional breakdown
function renderCountryTable(container, items, { showAll = false, limit = 5 } = {}) {
  container.innerHTML = '';
  if (!items || items.length === 0) {
    const msg = createEl('div');
    msg.style.cssText = 'padding:40px; text-align:center; color:var(--muted); font-size:14px;';
    msg.textContent = 'No geographic data yet';
    container.appendChild(msg);
    return;
  }
  
  const displayItems = showAll ? items : items.slice(0, limit);
  
  const table = createEl('table');
  table.style.cssText = 'width:100%; border-collapse:collapse;';
  
  // Header
  const thead = createEl('thead');
  const headerRow = createEl('tr');
  headerRow.innerHTML = `
    <th style="text-align:left; padding:12px; font-size:12px; font-weight:600; color:var(--muted); border-bottom:1px solid var(--stroke);">Country</th>
    <th style="text-align:right; padding:12px; font-size:12px; font-weight:600; color:var(--muted); border-bottom:1px solid var(--stroke);">Users</th>
    <th style="text-align:right; padding:12px; font-size:12px; font-weight:600; color:var(--muted); border-bottom:1px solid var(--stroke);">Share</th>
  `;
  thead.appendChild(headerRow);
  table.appendChild(thead);
  
  // Body
  const tbody = createEl('tbody');
  const total = items.reduce((a, it) => a + it.value, 0);
  
  for (const item of displayItems) {
    const row = createEl('tr');
    row.style.cssText = 'border-bottom:1px solid var(--stroke);';
    
    const nameCell = createEl('td');
    nameCell.style.cssText = 'padding:14px 12px; font-size:14px; font-weight:500;';
    const countryCode = item.label || '';
    const countryName = COUNTRY_NAMES[countryCode] || countryCode || 'Unknown';
    nameCell.innerHTML = `<div style="display:flex; align-items:center; gap:8px;"><span style="font-size:16px;">${getCountryFlag(countryCode)}</span><span>${countryName}</span></div>`;
    row.appendChild(nameCell);
    
    const valueCell = createEl('td');
    valueCell.style.cssText = 'padding:14px 12px; font-size:14px; text-align:right; color:var(--text);';
    valueCell.textContent = fmtNumber(item.value);
    row.appendChild(valueCell);
    
    const pctCell = createEl('td');
    pctCell.style.cssText = 'padding:14px 12px; font-size:14px; text-align:right; font-weight:600; color:var(--primary);';
    const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0.0';
    pctCell.textContent = `${pct}%`;
    row.appendChild(pctCell);
    
    tbody.appendChild(row);
  }
  
  table.appendChild(tbody);
  container.appendChild(table);
  
  // "See All" button if there are more countries
  if (!showAll && items.length > limit) {
    const btnWrap = createEl('div');
    btnWrap.style.cssText = 'padding:16px 12px 0; display:flex; justify-content:center;';
    
    const btn = createEl('button', 'btn btnGhost');
    btn.textContent = `See all ${items.length} countries`;
    btn.style.cssText = 'font-size:13px; padding:10px 20px;';
    btn.addEventListener('click', () => {
      openDrawer('Geographic Distribution — All Countries', (body) => {
        body.style.padding = '0';
        body.style.maxHeight = '70vh';
        body.style.overflowY = 'auto';
        const allContainer = createEl('div');
        allContainer.style.cssText = 'padding:16px;';
        renderCountryTable(allContainer, items, { showAll: true });
        body.appendChild(allContainer);
      });
    });
    btnWrap.appendChild(btn);
    container.appendChild(btnWrap);
  }
}

function updateBadge(mode, countries) {
  const m = String(mode || 'global').toLowerCase();
  if (m === 'countries') return countries && countries.length ? 'Countries' : 'Countries';
  return 'Global';
}

function renderUpdateEditor(body, initial, { onSaved } = {}) {
  const state = {
    id: initial?.id ? Number(initial.id) : null,
    version: String(initial?.version || ''),
    enabled: initial?.enabled !== false,
    title: String(initial?.title || ''),
    text: String(initial?.text || ''),
    click_url: initial?.click_url ? String(initial.click_url) : '',
    label: String(initial?.label || 'Update'),
    // Updates are global for the whole app by default (no country targeting in UI).
    targeting_mode: 'global',
    target_countries: []
  };

  const wrap = createEl('div', 'grid');
  const formCard = createEl('div', 'card chart');
  formCard.innerHTML = `<div class="cardHeader"><div><div class="cardTitle">${state.id ? 'Edit update' : 'Create update'}</div><div class="cardSub">This controls when users see an update prompt</div></div></div>`;

  const grid = createEl('div', 'formGrid');
  const field = (label, el, cls) => {
    const w = createEl('div', `field ${cls || ''}`.trim());
    const l = createEl('div', 'label');
    l.textContent = label;
    w.appendChild(l);
    w.appendChild(el);
    return w;
  };

  const versionIn = document.createElement('input');
  versionIn.className = 'input';
  versionIn.placeholder = '1.2.3';
  versionIn.value = state.version;
  versionIn.addEventListener('input', () => { state.version = versionIn.value; });
  grid.appendChild(field('Version', versionIn, 'half'));

  const enabledWrap = createEl('div', 'field half');
  const enabledLabel = createEl('div', 'label');
  enabledLabel.textContent = 'Enabled';
  const toggleRow = createEl('div', 'toggleRow');
  const toggleText = createEl('div');
  toggleText.style.color = 'var(--muted)';
  toggleText.style.fontSize = '13px';
  toggleText.textContent = state.enabled ? 'On' : 'Off';
  const toggle = createEl('div', `toggle ${state.enabled ? 'isOn' : ''}`.trim());
  const knob = createEl('div', 'toggleKnob');
  toggle.appendChild(knob);
  toggle.addEventListener('click', () => {
    state.enabled = !state.enabled;
    toggle.classList.toggle('isOn', state.enabled);
    toggleText.textContent = state.enabled ? 'On' : 'Off';
  });
  toggleRow.appendChild(toggleText);
  toggleRow.appendChild(toggle);
  enabledWrap.appendChild(enabledLabel);
  enabledWrap.appendChild(toggleRow);
  grid.appendChild(enabledWrap);

  const titleIn = document.createElement('input');
  titleIn.className = 'input';
  titleIn.value = state.title;
  titleIn.addEventListener('input', () => { state.title = titleIn.value; });
  grid.appendChild(field('Title', titleIn));

  const textIn = document.createElement('textarea');
  textIn.className = 'textarea';
  textIn.value = state.text;
  textIn.addEventListener('input', () => { state.text = textIn.value; });
  grid.appendChild(field('Message', textIn));

  const clickIn = document.createElement('input');
  clickIn.className = 'input';
  clickIn.placeholder = 'https://onetv.media/ (optional)';
  clickIn.value = state.click_url;
  clickIn.addEventListener('input', () => { state.click_url = clickIn.value; });
  grid.appendChild(field('Link (optional)', clickIn));

  formCard.appendChild(grid);

  const actions = createEl('div', 'cardActions');
  const cancel = createEl('button', 'btn');
  cancel.type = 'button';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', () => closeDrawer());
  actions.appendChild(cancel);

  const save = createEl('button', 'btn btnPrimary');
  save.type = 'button';
  save.textContent = 'Save';
  save.addEventListener('click', async () => {
    try {
      const url = String(state.click_url || '').trim();
      const payload = {
        id: state.id || undefined,
        version: String(state.version || '').trim(),
        enabled: Boolean(state.enabled),
        title: String(state.title || '').trim(),
        text: String(state.text || '').trim(),
        // Default download link if not specified.
        click_url: url || 'https://onetv.media/',
        label: String(state.label || 'Update').trim() || 'Update',
        targeting_mode: 'global',
        target_countries: []
      };

      // #region agent log
      try {
        fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'control.entry.js:renderUpdateEditor',message:'saving update payload',data:{hasId:!!payload.id,version:payload.version,enabled:payload.enabled,hasClickUrl:!!payload.click_url,targeting_mode:payload.targeting_mode},timestamp:Date.now(),sessionId:'debug-session',runId:'updates-ui-v2',hypothesisId:'H_ADMIN_UPD_1'})}).catch(()=>{});
      } catch (_) {}
      // #endregion

      if (state.id) {
        await apiJson('/admin/updates', { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiJson('/admin/updates', { method: 'POST', body: JSON.stringify(payload) });
      }
      toast('ok', 'Saved', 'Update rule saved.');
      closeDrawer();
      onSaved && onSaved();
    } catch (_) {
      toast('err', 'Save failed', 'Please check the fields and try again.');
    }
  });
  actions.appendChild(save);
  formCard.appendChild(actions);

  wrap.appendChild(formCard);
  body.appendChild(wrap);
}

async function fetchInsightsDaily(days, eventType, refIdOrOptions) {
  const qs = new URLSearchParams();
  qs.set('granularity', 'daily');
  qs.set('days', String(days));
  if (eventType) qs.set('event_type', eventType);
  
  // Support both refId (string) or options object
  if (typeof refIdOrOptions === 'string') {
    qs.set('ref_type', 'ad');
    qs.set('ref_id', refIdOrOptions);
  } else if (refIdOrOptions && typeof refIdOrOptions === 'object') {
    const { country, refType, refId } = refIdOrOptions;
    if (country) qs.set('country', country);
    if (refType) qs.set('ref_type', refType);
    if (refId) qs.set('ref_id', refId);
  }
  
  return await apiJson(`/admin/insights?${qs.toString()}`, { method: 'GET' });
}

function sumByDayTotals(totals, eventType) {
  const out = new Map();
  for (const t of (Array.isArray(totals) ? totals : [])) {
    if (!t || t.event_type !== eventType) continue;
    const day = String(t.day || '').slice(0, 10);
    const c = Number(t.count || 0);
    if (!day) continue;
    out.set(day, (out.get(day) || 0) + (Number.isFinite(c) ? c : 0));
  }
  return out;
}

function normalizeDateDays(map, days) {
  // Ensure series includes last N days ending today (UTC date from client).
  const out = [];
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    out.push({ x: key, y: map.get(key) || 0 });
  }
  return out;
}

function topCountries(rows, limit = 6) {
  const by = new Map();
  for (const r of (Array.isArray(rows) ? rows : [])) {
    const c = String(r.country || '').trim().toUpperCase() || 'ZZ';
    const v = Number(r.count || 0);
    by.set(c, (by.get(c) || 0) + (Number.isFinite(v) ? v : 0));
  }
  const arr = Array.from(by.entries()).map(([country, value]) => ({ label: country, value }));
  arr.sort((a, b) => b.value - a.value);
  return arr.slice(0, limit);
}

async function renderDashboard(root, rangeDays, selectedAdId = null) {
  root.innerHTML = '';
  
  // Fetch ads first to get list of current (non-deleted) ads
  let allAds = [];
  let validAdIds = [];
  try {
    const adsResp = await apiJson('/admin/ad', { method: 'GET' });
    allAds = Array.isArray(adsResp.ads) ? adsResp.ads : [];
    validAdIds = allAds.map(ad => String(ad.id));
  } catch (_) {}
  
  // Header with title and organized filters
  const header = createEl('div');
  header.style.cssText = 'margin-bottom:24px;';
  
  const titleRow = createEl('div');
  titleRow.style.cssText = 'display:flex; align-items:center; justify-content:space-between; margin-bottom:16px;';
  
  const title = createEl('div');
  title.style.cssText = 'font-size:18px; font-weight:700;';
  title.textContent = selectedAdId ? 'Ad Performance' : 'Global Performance';
  titleRow.appendChild(title);
  header.appendChild(titleRow);
  
  // Organized filter row with all controls
  const filterRow = createEl('div');
  filterRow.style.cssText = 'display:flex; align-items:center; gap:16px; flex-wrap:wrap;';
  
  // Ad filter group
  const adFilterGroup = createEl('div');
  adFilterGroup.style.cssText = 'display:flex; align-items:center; gap:8px;';
  const filterLabel = createEl('div');
  filterLabel.style.cssText = 'font-size:13px; color:var(--muted); font-weight:500;';
  filterLabel.textContent = 'Filter:';
  adFilterGroup.appendChild(filterLabel);
  
  const adSelect = createEl('select', 'select');
  adSelect.style.minWidth = '200px';
  adSelect.innerHTML = '<option value="">All ads (global)</option>';
  adSelect.addEventListener('change', async () => {
    const val = adSelect.value;
    await renderRoute('dashboard', val || null);
  });
  for (const ad of allAds) {
    const opt = document.createElement('option');
    opt.value = ad.id;
    opt.textContent = ad.title || ad.id;
    if (selectedAdId && ad.id === selectedAdId) opt.selected = true;
    adSelect.appendChild(opt);
  }
  adFilterGroup.appendChild(adSelect);
  filterRow.appendChild(adFilterGroup);
  
  // Date range selector
  const rangeGroup = createEl('div');
  rangeGroup.style.cssText = 'display:flex; align-items:center; gap:8px;';
  const rangeLabel = createEl('div');
  rangeLabel.style.cssText = 'font-size:13px; color:var(--muted); font-weight:500;';
  rangeLabel.textContent = 'Period:';
  rangeGroup.appendChild(rangeLabel);
  
  const rangeSelect = createEl('select', 'select');
  rangeSelect.innerHTML = `
    <option value="7">Last 7 days</option>
    <option value="30" ${rangeDays === 30 ? 'selected' : ''}>Last 30 days</option>
    <option value="90">Last 90 days</option>
  `;
  rangeSelect.value = String(rangeDays);
  rangeSelect.addEventListener('change', async () => {
    // Sync the local rangeSelect value to the top bar's rangeSelect (which renderRoute reads)
    const topBarRangeSelect = $('rangeSelect');
    if (topBarRangeSelect) {
      topBarRangeSelect.value = rangeSelect.value;
    }
    await renderRoute('dashboard', selectedAdId);
  });
  rangeGroup.appendChild(rangeSelect);
  filterRow.appendChild(rangeGroup);
  
  // Refresh button
  const refreshBtn = createEl('button', 'btn btnPrimary');
  refreshBtn.textContent = 'Refresh';
  refreshBtn.style.cssText = 'padding:8px 16px; font-size:13px;';
  refreshBtn.addEventListener('click', async () => {
    await renderRoute('dashboard', selectedAdId);
  });
  filterRow.appendChild(refreshBtn);
  
  header.appendChild(filterRow);
  root.appendChild(header);

  const grid = createEl('div', 'grid');

  // KPIs (use daily totals, compare today vs yesterday)
  // Also fetch all-time data to show worldwide totals
  const [opens30, adShown30, adClick30, updateShown30, opens365] = await Promise.all([
    fetchInsightsDaily(rangeDays, 'app_open', selectedAdId),
    fetchInsightsDaily(rangeDays, 'ad_shown', selectedAdId),
    fetchInsightsDaily(rangeDays, 'ad_clicked', selectedAdId),
    fetchInsightsDaily(rangeDays, 'update_shown'),
    fetchInsightsDaily(365, 'app_open', selectedAdId) // All-time (last year)
  ]);

  // Filter insights to only include current ads (exclude deleted ads from global view)
  const filterByValidAds = (rows) => {
    if (selectedAdId) return rows; // If specific ad selected, return as-is
    if (!Array.isArray(rows)) return rows;
    // For global view, only include data from ads that currently exist, or non-ad events
    return rows.filter(row => {
      // Include all non-ad events (app_open, update_shown, etc without ref_id)
      if (!row.ref_id || row.ref_type !== 'ad') return true;
      // For ad events, only include if ad still exists
      return validAdIds.includes(String(row.ref_id));
    });
  };

  // Filter totals to exclude deleted ads
  const filterTotalsByValidAds = (totals) => {
    if (selectedAdId) return totals; // If specific ad selected, return as-is
    if (!Array.isArray(totals)) return totals;
    return totals.filter(t => {
      if (!t.ref_id || t.ref_type !== 'ad') return true;
      return validAdIds.includes(String(t.ref_id));
    });
  };

  const opensMap = sumByDayTotals(filterTotalsByValidAds(opens30.totals), 'app_open');
  const adShownMap = sumByDayTotals(filterTotalsByValidAds(adShown30.totals), 'ad_shown');
  const adClickMap = sumByDayTotals(filterTotalsByValidAds(adClick30.totals), 'ad_clicked');
  const updShownMap = sumByDayTotals(filterTotalsByValidAds(updateShown30.totals), 'update_shown');

  const seriesOpens = normalizeDateDays(opensMap, rangeDays);
  const seriesAdShown = normalizeDateDays(adShownMap, rangeDays);
  const seriesAdClick = normalizeDateDays(adClickMap, rangeDays);
  const seriesUpdShown = normalizeDateDays(updShownMap, rangeDays);

  const todayIdx = seriesOpens.length - 1;
  const todayOpens = seriesOpens[todayIdx]?.y || 0;
  const ydayOpens = seriesOpens[todayIdx - 1]?.y || 0;
  const todayAdShown = seriesAdShown[todayIdx]?.y || 0;
  const ydayAdShown = seriesAdShown[todayIdx - 1]?.y || 0;
  const todayAdClick = seriesAdClick[todayIdx]?.y || 0;
  const ydayAdClick = seriesAdClick[todayIdx - 1]?.y || 0;
  const todayUpdShown = seriesUpdShown[todayIdx]?.y || 0;
  const ydayUpdShown = seriesUpdShown[todayIdx - 1]?.y || 0;

  // Calculate worldwide totals
  const totalWorldwideOpens = opens365.totals.reduce((a, t) => a + (Number(t.count) || 0), 0);
  
  // Fetch real-time active users
  let activeNow = 0;
  try {
    const activeRes = await fetch('/admin/active-now', {
      headers: { 'Accept': 'application/json' }
    });
    if (activeRes.ok) {
      const activeData = await activeRes.json();
      activeNow = activeData.active_count || 0;
    }
  } catch (e) {
    console.warn('[Dashboard] Failed to fetch active-now:', e);
  }

  // Calculate CTR
  const totalShown = seriesAdShown.reduce((a, p) => a + p.y, 0);
  const totalClicks = seriesAdClick.reduce((a, p) => a + p.y, 0);
  const ctr = totalShown > 0 ? ((totalClicks / totalShown) * 100).toFixed(2) : '0.00';

  // Top row: Key business metrics (3 cards)
  // Unique installs (one per machine) from /admin/installs (privacy: one-way hash, no raw IDs).
  let installsTotal = 0;
  try {
    const ir = await fetch('/admin/installs', { headers: { 'Accept': 'application/json' } });
    const ij = ir.ok ? await ir.json() : null;
    installsTotal = Number(ij?.installs_total || 0);
  } catch (_) {}
  grid.appendChild(kpiCard('Unique installs', fmtNumber(installsTotal), { kind: 'flat', text: 'One per machine' }));
  const activeCard = kpiCard('Active now', fmtNumber(activeNow), { kind: 'flat', text: 'Real-time sessions' });
  const activeValueEl = activeCard.querySelector('[data-kpi-value]');
  grid.appendChild(activeCard);
  grid.appendChild(kpiCard('Today\'s opens', fmtNumber(todayOpens), trendFrom(todayOpens, ydayOpens)));

  // Keep Active now updated without manual refresh (2s polling).
  const __dashToken = currentRenderToken;
  if (activeValueEl) {
    const tick = async () => {
      if (__dashToken != currentRenderToken) return; // route changed
      try {
        const r = await fetch('/admin/active-now', { headers: { 'Accept': 'application/json' } });
        const j = r.ok ? await r.json() : null;
        const n = Number(j?.active_count || 0);
        activeValueEl.textContent = fmtNumber(n);
      } catch (e) {}
    };
    tick();
    const iv = setInterval(() => { tick(); }, 2000);
    // Ensure it stops on route change
    const stopIfRouteChanges = () => { if (__dashToken != currentRenderToken) { try { clearInterval(iv); } catch (_) {} window.removeEventListener('hashchange', stopIfRouteChanges); } };
    window.addEventListener('hashchange', stopIfRouteChanges);
  }

  // Charts
  const opensCard = createEl('div', 'card chart');
  opensCard.innerHTML = `<div class="cardHeader"><div><div class="cardTitle">App opens</div><div class="cardSub">Last ${rangeDays} days</div></div></div>`;
  const opensCanvas = createEl('div', 'chartCanvas tall');
  opensCard.appendChild(opensCanvas);
  grid.appendChild(opensCard);

  // Bottom row: Top countries bar chart + CTR gauge
  const countriesCard = createEl('div', 'card chart half');
  
  // Header with "See more" button
  const countriesHeader = createEl('div', 'cardHeader');
  const countriesHeaderInfo = createEl('div');
  countriesHeaderInfo.innerHTML = `<div class="cardTitle">Top countries</div><div class="cardSub">App opens by country (last ${rangeDays} days)</div>`;
  countriesHeader.appendChild(countriesHeaderInfo);
  
  const seeMoreBtn = createEl('button', 'btn btnGhost');
  seeMoreBtn.textContent = 'See more';
  seeMoreBtn.style.cssText = 'font-size:12px; padding:6px 12px;';
  seeMoreBtn.addEventListener('click', () => {
    openDrawer('All Countries — Users Ranking', (body) => {
      body.style.padding = '0';
      body.style.maxHeight = '70vh';
      body.style.overflowY = 'auto';
      const allContainer = createEl('div');
      allContainer.style.cssText = 'padding:16px;';
      
      // Fetch and render all countries
      const allCountries = topCountries(opens30.rows, 100); // Get top 100
      const allCountryBars = allCountries.map(c => ({
        label: `${getCountryFlag(c.label)} ${COUNTRY_NAMES[c.label] || c.label}`,
        value: c.value,
        countryCode: c.label
      }));
      
      // Render as table for modal
      const table = createEl('table');
      table.style.cssText = 'width:100%; border-collapse:collapse;';
      table.innerHTML = `
        <thead>
          <tr>
            <th style="text-align:left; padding:12px; font-size:12px; font-weight:600; color:var(--muted); border-bottom:1px solid var(--stroke);">Rank</th>
            <th style="text-align:left; padding:12px; font-size:12px; font-weight:600; color:var(--muted); border-bottom:1px solid var(--stroke);">Country</th>
            <th style="text-align:right; padding:12px; font-size:12px; font-weight:600; color:var(--muted); border-bottom:1px solid var(--stroke);">Users</th>
          </tr>
        </thead>
      `;
      const tbody = createEl('tbody');
      
      for (let i = 0; i < allCountryBars.length; i++) {
        const row = createEl('tr');
        row.style.cssText = 'border-bottom:1px solid var(--stroke);';
        
        const rankCell = createEl('td');
        rankCell.style.cssText = 'padding:14px 12px; font-size:14px; font-weight:700; color:var(--primary);';
        rankCell.textContent = `#${i + 1}`;
        row.appendChild(rankCell);
        
        const countryCell = createEl('td');
        countryCell.style.cssText = 'padding:14px 12px; font-size:14px;';
        countryCell.textContent = allCountryBars[i].label;
        row.appendChild(countryCell);
        
        const usersCell = createEl('td');
        usersCell.style.cssText = 'padding:14px 12px; font-size:14px; text-align:right; font-weight:600;';
        usersCell.textContent = fmtNumber(allCountryBars[i].value);
        row.appendChild(usersCell);
        
        tbody.appendChild(row);
      }
      
      table.appendChild(tbody);
      allContainer.appendChild(table);
      body.appendChild(allContainer);
    });
  });
  countriesHeader.appendChild(seeMoreBtn);
  countriesCard.appendChild(countriesHeader);
  
  const countriesCanvas = createEl('div', 'chartCanvas');
  countriesCard.appendChild(countriesCanvas);
  grid.appendChild(countriesCard);
  
  // CTR as a circular gauge chart (positioned to the right of countries chart)
  const ctrCard = createEl('div', 'card chart half');
  ctrCard.innerHTML = `<div class="cardHeader"><div><div class="cardTitle">Click-through rate</div><div class="cardSub">Last ${rangeDays} days</div></div></div>`;
  const ctrCanvas = createEl('div');
  ctrCard.appendChild(ctrCanvas);
  grid.appendChild(ctrCard);

  root.appendChild(grid);

  // Render charts after layout
  requestAnimationFrame(() => {
    renderLineChart(opensCanvas, seriesOpens);
    renderGaugeChart(ctrCanvas, parseFloat(ctr), { clicks: totalClicks, impressions: totalShown });
    
    // Render top 5 countries by app users (app_open events) as bar chart
    // Filter to only include current ads if in global view
    const filteredOpensRows = filterByValidAds(opens30.rows);
    const topC = topCountries(filteredOpensRows, 5); // Get top 5 countries from filtered app_open events
    
    // Add country flags and names for display
    const countryBars = topC.map(c => ({
      label: `${getCountryFlag(c.label)} ${COUNTRY_NAMES[c.label] || c.label}`,
      value: c.value,
      countryCode: c.label
    }));
    
    renderBarChart(countriesCanvas, countryBars);
  });
}

// fetchInsightsDaily is defined elsewhere - removed duplicate

function formatUrlPretty(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    const host = u.host;
    const path = (u.pathname || '/').replace(/\/+$/, '') || '/';
    return `${host}${path}${u.search ? u.search : ''}`;
  } catch (_) {
    return s;
  }
}

function openDrawer(title, render) {
  $('drawerTitle').textContent = title;
  const body = $('drawerBody');
  body.innerHTML = '';
  render(body);
  $('overlay').hidden = false;
}

function closeDrawer() {
  $('overlay').hidden = true;
}

function adTargetingBadge(ad) {
  const mode = String(ad?.targeting_mode || 'global').toLowerCase();
  if (mode === 'countries') return { text: 'Countries', cls: '' };
  return { text: 'Global', cls: '' };
}

function adPreviewCard(ad, { onEdit, onDeactivate } = {}) {
  const c = createEl('div', 'card');
  const head = createEl('div', 'cardHeader');
  const left = createEl('div');
  const tt = createEl('div', 'cardTitle');
  tt.textContent = 'Active ad';
  const ss = createEl('div', 'cardSub');
  ss.textContent = 'This is what appears in the app';
  left.appendChild(tt);
  left.appendChild(ss);
  head.appendChild(left);

  const badge = createEl('div', 'badge');
  const b = adTargetingBadge(ad);
  badge.textContent = b.text;
  head.appendChild(badge);
  c.appendChild(head);

  const title = createEl('div', 'previewTitle');
  title.textContent = String(ad?.title || 'No active ad');
  c.appendChild(title);

  const text = createEl('div', 'previewText');
  text.textContent = String(ad?.text || 'Create an ad to show it to users.');
  c.appendChild(text);

  if (ad?.image_url) {
    const imgWrap = createEl('div', 'previewImage');
    const img = document.createElement('img');
    img.alt = '';
    img.src = String(ad.image_url);
    imgWrap.appendChild(img);
    c.appendChild(imgWrap);
  }

  if (ad?.click_url) {
    const url = createEl('div', 'previewUrl');
    url.textContent = formatUrlPretty(ad.click_url);
    c.appendChild(url);
  }

  const actions = createEl('div', 'cardActions');
  const edit = createEl('button', 'btn');
  edit.type = 'button';
  edit.textContent = '✏️ Edit Ad Details';
  edit.title = 'Change the ad content, image, or targeting';
  edit.addEventListener('click', () => onEdit && onEdit());
  actions.appendChild(edit);

  const deact = createEl('button', 'btn btnDanger');
  deact.type = 'button';
  deact.textContent = '🔴 Turn Off Ad';
  deact.title = 'Stop showing this ad to users';
  deact.disabled = !ad;
  deact.addEventListener('click', () => onDeactivate && onDeactivate());
  actions.appendChild(deact);
  
  // Add helper text
  if (ad) {
    const helper = createEl('div');
    helper.style.cssText = 'font-size: 12px; color: var(--muted); margin-top: 10px; line-height: 1.4;';
    helper.textContent = '💡 This ad is currently shown to users in the app. Click "Turn Off Ad" to stop showing it.';
    c.appendChild(helper);
  }
  c.appendChild(actions);

  return c;
}

// Country database with names
const COUNTRIES = [
  {code:'AF',name:'Afghanistan'},{code:'AL',name:'Albania'},{code:'DZ',name:'Algeria'},{code:'AR',name:'Argentina'},{code:'AU',name:'Australia'},
  {code:'AT',name:'Austria'},{code:'BH',name:'Bahrain'},{code:'BD',name:'Bangladesh'},{code:'BY',name:'Belarus'},{code:'BE',name:'Belgium'},
  {code:'BR',name:'Brazil'},{code:'BG',name:'Bulgaria'},{code:'CA',name:'Canada'},{code:'CL',name:'Chile'},{code:'CN',name:'China'},
  {code:'CO',name:'Colombia'},{code:'CR',name:'Costa Rica'},{code:'HR',name:'Croatia'},{code:'CU',name:'Cuba'},{code:'CZ',name:'Czech Republic'},
  {code:'DK',name:'Denmark'},{code:'EG',name:'Egypt'},{code:'EE',name:'Estonia'},{code:'FI',name:'Finland'},{code:'FR',name:'France'},
  {code:'DE',name:'Germany'},{code:'GR',name:'Greece'},{code:'HK',name:'Hong Kong'},{code:'HU',name:'Hungary'},{code:'IS',name:'Iceland'},
  {code:'IN',name:'India'},{code:'ID',name:'Indonesia'},{code:'IR',name:'Iran'},{code:'IQ',name:'Iraq'},{code:'IE',name:'Ireland'},
  {code:'IL',name:'Israel'},{code:'IT',name:'Italy'},{code:'JP',name:'Japan'},{code:'JO',name:'Jordan'},{code:'KZ',name:'Kazakhstan'},
  {code:'KE',name:'Kenya'},{code:'KW',name:'Kuwait'},{code:'LV',name:'Latvia'},{code:'LB',name:'Lebanon'},{code:'LY',name:'Libya'},
  {code:'LT',name:'Lithuania'},{code:'MY',name:'Malaysia'},{code:'MX',name:'Mexico'},{code:'MA',name:'Morocco'},{code:'NL',name:'Netherlands'},
  {code:'NZ',name:'New Zealand'},{code:'NG',name:'Nigeria'},{code:'NO',name:'Norway'},{code:'OM',name:'Oman'},{code:'PK',name:'Pakistan'},
  {code:'PS',name:'Palestine'},{code:'PE',name:'Peru'},{code:'PH',name:'Philippines'},{code:'PL',name:'Poland'},{code:'PT',name:'Portugal'},
  {code:'QA',name:'Qatar'},{code:'RO',name:'Romania'},{code:'RU',name:'Russia'},{code:'SA',name:'Saudi Arabia'},{code:'RS',name:'Serbia'},
  {code:'SG',name:'Singapore'},{code:'SK',name:'Slovakia'},{code:'SI',name:'Slovenia'},{code:'ZA',name:'South Africa'},{code:'KR',name:'South Korea'},
  {code:'ES',name:'Spain'},{code:'SE',name:'Sweden'},{code:'CH',name:'Switzerland'},{code:'SY',name:'Syria'},{code:'TW',name:'Taiwan'},
  {code:'TH',name:'Thailand'},{code:'TR',name:'Turkey'},{code:'UA',name:'Ukraine'},{code:'AE',name:'UAE'},{code:'GB',name:'United Kingdom'},
  {code:'US',name:'United States'},{code:'VE',name:'Venezuela'},{code:'VN',name:'Vietnam'},{code:'YE',name:'Yemen'}
];

function renderAdEditor(body, initial, onSaved) {
  const state = {
    id: String(initial?.id || ''),
    title: String(initial?.title || ''),
    text: String(initial?.text || ''),
    image_url: initial?.image_url ? String(initial.image_url) : '',
    click_url: String(initial?.click_url || ''),
    label: String(initial?.label || 'Promotion'),
    targeting_mode: String(initial?.targeting_mode || 'global'),
    target_countries: Array.isArray(initial?.target_countries) ? initial.target_countries.slice() : []
  };

  const layout = createEl('div');
  const form = createEl('div');
  form.style.maxWidth = '720px';
  form.style.margin = '0 auto';

  // Simple field helper
  function field(label, input, hint) {
    const wrap = createEl('div');
    wrap.style.marginBottom = '24px';
    const lbl = createEl('label');
    lbl.style.cssText = 'display:block; font-weight:600; margin-bottom:8px; font-size:14px;';
    lbl.textContent = label;
    wrap.appendChild(lbl);
    wrap.appendChild(input);
    if (hint) {
      const h = createEl('div');
      h.style.cssText = 'margin-top:6px; font-size:13px; color:var(--muted);';
      h.textContent = hint;
      wrap.appendChild(h);
    }
    return wrap;
  }

  // Title
  const titleIn = createEl('input', 'input');
  titleIn.value = state.title;
  titleIn.placeholder = 'e.g., Special Offer!';
  titleIn.required = true;
  titleIn.addEventListener('input', () => state.title = titleIn.value);
  form.appendChild(field('What should the ad say?', titleIn, 'A short, attention-grabbing title'));

  // Description
  const textIn = createEl('textarea', 'textarea');
  textIn.value = state.text;
  textIn.placeholder = 'Tell users about your offer...';
  textIn.required = true;
  textIn.addEventListener('input', () => state.text = textIn.value);
  form.appendChild(field('More details', textIn, 'Explain what makes this special'));

  // Link URL
  const clickIn = createEl('input', 'input');
  clickIn.value = state.click_url;
  clickIn.placeholder = 'https://yourdomain.com/offer';
  clickIn.type = 'url';
  clickIn.required = true;
  clickIn.pattern = 'https?://.*';
  clickIn.addEventListener('input', () => state.click_url = clickIn.value);
  form.appendChild(field('Where should it take users?', clickIn, 'Must start with http:// or https://'));

  // Image upload
  const imageWrap = createEl('div');
  imageWrap.style.marginBottom = '24px';
  const imageLbl = createEl('label');
  imageLbl.style.cssText = 'display:block; font-weight:600; margin-bottom:8px; font-size:14px;';
  imageLbl.textContent = 'Add an image?';
  imageWrap.appendChild(imageLbl);
  
  const imagePreview = createEl('div');
  imagePreview.style.cssText = 'width:100%; height:160px; border:2px dashed var(--stroke); border-radius:12px; display:flex; align-items:center; justify-content:center; background:var(--panel2); cursor:pointer; margin-bottom:12px; overflow:hidden;';
  
  if (state.image_url) {
    const img = createEl('img');
    img.src = state.image_url;
    img.style.cssText = 'max-width:100%; max-height:100%; object-fit:contain;';
    imagePreview.appendChild(img);
  } else {
    const placeholder = createEl('div');
    placeholder.style.cssText = 'color:var(--muted); font-size:14px;';
    placeholder.textContent = '📷 Click to upload image';
    imagePreview.appendChild(placeholder);
  }
  
  const fileInput = createEl('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/jpeg,image/jpg,image/png,image/gif';
  fileInput.style.display = 'none';
  
  imagePreview.addEventListener('click', () => fileInput.click());
  
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast('err', 'File too large', 'Please use an image smaller than 5MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const rawImageUrl = e.target.result;
      
      // Open image crop editor
      ImageCropEditor(rawImageUrl, (croppedImageUrl) => {
        // Save cropped image
        state.image_url = croppedImageUrl;
        imagePreview.innerHTML = '';
        const img = createEl('img');
        img.src = state.image_url;
        img.style.cssText = 'max-width:100%; max-height:100%; object-fit:contain;';
        imagePreview.appendChild(img);
        updatePreview(); // Update live preview when image changes
      }, () => {
        // Cancelled - clear file input
        fileInput.value = '';
      });
    };
    reader.readAsDataURL(file);
  });
  
  imageWrap.appendChild(imagePreview);
  imageWrap.appendChild(fileInput);
  
  if (state.image_url) {
    const removeBtn = createEl('button', 'btn');
    removeBtn.type = 'button';
    removeBtn.textContent = '✕ Remove image';
    removeBtn.addEventListener('click', () => {
      state.image_url = '';
      imagePreview.innerHTML = '<div style="color:var(--muted); font-size:14px;">📷 Click to upload image</div>';
      fileInput.value = '';
    });
    imageWrap.appendChild(removeBtn);
  }
  
  const hint = createEl('div');
  hint.style.cssText = 'margin-top:6px; font-size:13px; color:var(--muted);';
  hint.textContent = 'Optional: Upload jpg, png, or gif (max 5MB)';
  imageWrap.appendChild(hint);
  form.appendChild(imageWrap);

  // Targeting
  const modeWrap = createEl('div');
  modeWrap.style.marginBottom = '24px';
  const modeLbl = createEl('label');
  modeLbl.style.cssText = 'display:block; font-weight:600; margin-bottom:12px; font-size:14px;';
  modeLbl.textContent = 'Who should see this ad?';
  modeWrap.appendChild(modeLbl);

  const globalBtn = createEl('button', 'btn');
  globalBtn.type = 'button';
  globalBtn.textContent = '🌍 Everyone worldwide';
  globalBtn.style.marginRight = '12px';
  if (state.targeting_mode === 'global') globalBtn.classList.add('btnPrimary');
  globalBtn.addEventListener('click', () => {
    state.targeting_mode = 'global';
    globalBtn.classList.add('btnPrimary');
    countriesBtn.classList.remove('btnPrimary');
    countryPicker.style.display = 'none';
  });

  const countriesBtn = createEl('button', 'btn');
  countriesBtn.type = 'button';
  countriesBtn.textContent = '🎯 Specific countries';
  if (state.targeting_mode === 'countries') countriesBtn.classList.add('btnPrimary');
  countriesBtn.addEventListener('click', () => {
    state.targeting_mode = 'countries';
    countriesBtn.classList.add('btnPrimary');
    globalBtn.classList.remove('btnPrimary');
    countryPicker.style.display = 'block';
  });

  modeWrap.appendChild(globalBtn);
  modeWrap.appendChild(countriesBtn);
  form.appendChild(modeWrap);

  // Country picker with search
  const countryPicker = createEl('div');
  countryPicker.style.cssText = 'margin-bottom:24px; padding:16px; border:1px solid var(--stroke); border-radius:12px; background:var(--panel2);';
  countryPicker.style.display = state.targeting_mode === 'countries' ? 'block' : 'none';

  const searchInput = createEl('input', 'input');
  searchInput.placeholder = 'Search countries (e.g., France, United...)';
  searchInput.style.marginBottom = '12px';

  const selectedWrap = createEl('div');
  selectedWrap.style.cssText = 'display:flex; flex-wrap:wrap; gap:8px; margin-bottom:12px; min-height:32px;';
  
  const suggestionsWrap = createEl('div');
  suggestionsWrap.style.cssText = 'max-height:200px; overflow:auto;';

  function renderSelected() {
    selectedWrap.innerHTML = '';
    if (state.target_countries.length === 0) {
      const empty = createEl('div');
      empty.style.cssText = 'color:var(--muted); font-size:13px; font-style:italic;';
      empty.textContent = 'No countries selected yet';
      selectedWrap.appendChild(empty);
      return;
    }
    for (const code of state.target_countries) {
      const country = COUNTRIES.find(c => c.code === code);
      const tag = createEl('div');
      tag.style.cssText = 'display:inline-flex; align-items:center; gap:8px; padding:6px 12px; background:var(--primary); color:#1a1d24; border-radius:999px; font-size:13px; font-weight:600;';
      tag.innerHTML = `<span>${country ? country.name : code}</span><button type="button" style="background:none; border:none; color:#1a1d24; cursor:pointer; font-size:16px; line-height:1;">×</button>`;
      tag.querySelector('button').addEventListener('click', () => {
        state.target_countries = state.target_countries.filter(c => c !== code);
        renderSelected();
        renderSuggestions('');
      });
      selectedWrap.appendChild(tag);
    }
  }

  function renderSuggestions(query) {
    suggestionsWrap.innerHTML = '';
    const q = String(query || '').toLowerCase();
    const matches = COUNTRIES.filter(c => 
      !state.target_countries.includes(c.code) &&
      (c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q))
    ).slice(0, 10);

    if (matches.length === 0 && q) {
      const empty = createEl('div');
      empty.style.cssText = 'color:var(--muted); font-size:13px; padding:12px; text-align:center;';
      empty.textContent = 'No countries found';
      suggestionsWrap.appendChild(empty);
      return;
    }

    for (const c of matches) {
      const item = createEl('button');
      item.type = 'button';
      item.style.cssText = 'display:flex; justify-content:space-between; width:100%; padding:10px 12px; border:none; background:none; color:var(--text); cursor:pointer; border-radius:8px; font-size:14px; text-align:left;';
      item.innerHTML = `<span>${c.name}</span><span style="color:var(--muted); font-size:12px;">${c.code}</span>`;
      item.addEventListener('mouseenter', () => item.style.background = 'var(--panel)');
      item.addEventListener('mouseleave', () => item.style.background = 'none');
      item.addEventListener('click', () => {
        if (!state.target_countries.includes(c.code)) {
          state.target_countries.push(c.code);
          renderSelected();
          renderSuggestions(searchInput.value);
          searchInput.value = '';
        }
      });
      suggestionsWrap.appendChild(item);
    }
  }

  searchInput.addEventListener('input', () => renderSuggestions(searchInput.value));
  
  renderSelected();
  renderSuggestions('');

  countryPicker.appendChild(selectedWrap);
  countryPicker.appendChild(searchInput);
  countryPicker.appendChild(suggestionsWrap);
  form.appendChild(countryPicker);

  // === LIVE PREVIEW ===
  const previewSection = createEl('div');
  previewSection.style.cssText = 'margin:32px 0; padding:24px; border:2px solid var(--primary); border-radius:12px; background:var(--panel2);';
  
  const previewTitle = createEl('div');
  previewTitle.style.cssText = 'font-size:14px; font-weight:600; margin-bottom:16px; color:var(--primary);';
  previewTitle.textContent = '👁️ Live Preview';
  previewSection.appendChild(previewTitle);
  
  const previewCard = createEl('div');
  previewCard.style.cssText = 'padding:20px; background:var(--panel); border-radius:10px;';
  
  function updatePreview() {
    previewCard.innerHTML = '';
    
    // Horizontal layout: image left, text right (Telegram style)
    const layout = createEl('div');
    layout.style.cssText = 'display:flex; gap:16px; align-items:flex-start;';
    
    // Image on the left (fixed width)
    if (state.image_url) {
      const imgWrap = createEl('div');
      imgWrap.style.cssText = 'width:100px; height:100px; flex-shrink:0; border-radius:8px; background:var(--panel2); display:flex; align-items:center; justify-content:center; overflow:hidden;';
      const img = createEl('img');
      img.src = state.image_url;
      img.style.cssText = 'max-width:100%; max-height:100%; object-fit:contain;';
      imgWrap.appendChild(img);
      layout.appendChild(imgWrap);
    } else {
      // Placeholder when no image
      const placeholder = createEl('div');
      placeholder.style.cssText = 'width:100px; height:100px; flex-shrink:0; border-radius:8px; background:var(--panel2); display:flex; align-items:center; justify-content:center; color:var(--muted); font-size:12px;';
      placeholder.textContent = '📷';
      layout.appendChild(placeholder);
    }
    
    // Text content on the right
    const textWrap = createEl('div');
    textWrap.style.flex = '1';
    
    const t = createEl('div');
    t.style.cssText = 'font-size:16px; font-weight:700;';
    t.textContent = state.title || 'Your title here...';
    textWrap.appendChild(t);
    
    const txt = createEl('div');
    txt.style.cssText = 'color:var(--muted); font-size:13px; margin-top:6px; line-height:1.4;';
    txt.textContent = state.text || 'Your description here...';
    textWrap.appendChild(txt);
    
    if (state.click_url) {
      const link = createEl('div');
      link.style.cssText = 'color:var(--muted2); font-size:11px; margin-top:8px; word-break:break-all;';
      link.textContent = `🔗 ${state.click_url}`;
      textWrap.appendChild(link);
    }
    
    layout.appendChild(textWrap);
    previewCard.appendChild(layout);
  }
  
  updatePreview();
  
  // Update preview on any change
  titleIn.addEventListener('input', updatePreview);
  textIn.addEventListener('input', updatePreview);
  clickIn.addEventListener('input', updatePreview);
  
  previewSection.appendChild(previewCard);
  form.appendChild(previewSection);

  // Actions
  const actions = createEl('div');
  actions.style.cssText = 'display:flex; gap:12px; margin-top:24px;';
  
  const cancel = createEl('button', 'btn');
  cancel.type = 'button';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', () => closeDrawer());
  actions.appendChild(cancel);
  
  // Add delete button for existing ads (only when editing)
  if (initial && initial.id) {
    const deleteBtn = createEl('button', 'btn btnDanger');
    deleteBtn.type = 'button';
    deleteBtn.textContent = '🗑️ Delete';
    deleteBtn.addEventListener('click', async () => {
      if (!confirm(`Delete "${initial.title}"? This cannot be undone.`)) return;
      deleteBtn.disabled = true;
      deleteBtn.textContent = '⏳ Deleting...';
      try {
        await apiJson(`/admin/ad?id=${encodeURIComponent(initial.id)}`, { method: 'DELETE' });
        toast('ok', 'Deleted', 'Ad removed');
        closeDrawer();
        if (onSaved) onSaved();
      } catch (_) {
        toast('err', 'Delete failed', 'Try again');
        deleteBtn.disabled = false;
        deleteBtn.textContent = '🗑️ Delete';
      }
    });
    actions.appendChild(deleteBtn);
  }

  const save = createEl('button', 'btn btnPrimary');
  save.type = 'button';
  save.textContent = '💾 Save Ad';
  save.style.flex = '1';
  save.addEventListener('click', async () => {
    // Explicit validation with clear messages (use toast so it feels native, not annoying).
    const title = String(state.title || '').trim();
    const text = String(state.text || '').trim();
    const url = String(state.click_url || '').trim();
    if (!title) { toast('err', 'Missing title', 'Please enter a title for the ad.'); return; }
    if (!text) { toast('err', 'Missing description', 'Please enter a short description.'); return; }
    if (!url) { toast('err', 'Missing link', 'Please enter a link (must start with http:// or https://).'); return; }
    if (!/^https?:\/\//i.test(url)) { toast('err', 'Invalid link', 'Link must start with http:// or https://'); return; }
    
    // Show loading state
    save.disabled = true;
    save.textContent = '⏳ Saving...';
    save.style.opacity = '0.6';
    
    try {
      const payload = {
        id: String(state.id || '').trim() || `ad_${Date.now()}`,
        title: String(state.title || '').trim(),
        text: String(state.text || '').trim(),
        click_url: String(state.click_url || '').trim(),
        image_url: String(state.image_url || '').trim() || null,
        label: String(state.label || 'Promotion').trim() || 'Promotion',
        targeting_mode: String(state.targeting_mode || 'global'),
        target_countries: state.target_countries,
        active: false  // Don't activate on save
      };
      await apiJson('/admin/ad', { method: 'PUT', body: JSON.stringify(payload) });
      toast('ok', 'Saved!', 'Click "Activate" to show it to users');
      closeDrawer();
      onSaved && onSaved();
    } catch (e) {
      if (e.message === 'invalid_click_url') {
        toast('err', 'Invalid URL', 'Link must start with http:// or https://');
      } else {
        toast('err', 'Failed to save', e.message || 'Try again');
      }
    } finally {
      // Reset button state
      save.disabled = false;
      save.textContent = '💾 Save Ad';
      save.style.opacity = '1';
    }
  });
  actions.appendChild(save);
  form.appendChild(actions);

  body.appendChild(form);
}

async function renderAds(root) {
  // Fetch data
  const data = await apiJson('/admin/ad', { method: 'GET' });
  const active = data.active_ad || null;
  const allAds = Array.isArray(data.ads) ? data.ads.filter(a => !a.active) : [];
  
  root.innerHTML = '';

  // === ACTIVE AD SECTION ===
  const activeSection = createEl('div');
  activeSection.style.marginBottom = '24px';
  
  const activeHeader = createEl('div');
  activeHeader.style.cssText = 'display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;';
  const activeTitle = createEl('div');
  activeTitle.style.cssText = 'font-size:18px; font-weight:700;';
  activeTitle.textContent = '📢 Active Ad';
  activeHeader.appendChild(activeTitle);
  
  const createBtn = createEl('button', 'btn btnPrimary');
  createBtn.textContent = '➕ Create New Ad';
  createBtn.addEventListener('click', () => openDrawer('Create new ad', (body) => renderAdEditor(body, null, () => renderRoute('ads'))));
  activeHeader.appendChild(createBtn);
  activeSection.appendChild(activeHeader);

  if (active) {
    // Show visual preview card (Telegram style: horizontal layout)
    const previewCard = createEl('div', 'card');
    previewCard.style.cssText = 'padding:24px; background:var(--panel); border:2px solid var(--primary);';
    
    const targetBadge = createEl('div', 'badge badgePrimary');
    targetBadge.textContent = adTargetingBadge(active).text;
    previewCard.appendChild(targetBadge);
    
    // Horizontal layout container
    const layout = createEl('div');
    layout.style.cssText = 'display:flex; gap:20px; align-items:flex-start; margin-top:16px;';
    
    // Image on the left
    if (active.image_url) {
      const imgWrap = createEl('div');
      imgWrap.style.cssText = 'width:120px; height:120px; flex-shrink:0; border-radius:12px; overflow:hidden; background:var(--panel2); display:flex; align-items:center; justify-content:center;';
      const img = createEl('img');
      img.src = active.image_url;
      img.style.cssText = 'max-width:100%; max-height:100%; object-fit:contain;';
      imgWrap.appendChild(img);
      layout.appendChild(imgWrap);
    } else {
      // Placeholder if no image
      const placeholder = createEl('div');
      placeholder.style.cssText = 'width:120px; height:120px; flex-shrink:0; border-radius:12px; background:var(--panel2); display:flex; align-items:center; justify-content:center; color:var(--muted); font-size:32px;';
      placeholder.textContent = '📷';
      layout.appendChild(placeholder);
    }
    
    // Text content on the right
    const textWrap = createEl('div');
    textWrap.style.flex = '1';
    
    const title = createEl('div');
    title.style.cssText = 'font-size:20px; font-weight:700;';
    title.textContent = active.title;
    textWrap.appendChild(title);
    
    const text = createEl('div');
    text.style.cssText = 'color:var(--muted); margin-top:8px; line-height:1.5; font-size:14px;';
    text.textContent = active.text;
    textWrap.appendChild(text);
    
    const url = createEl('div');
    url.style.cssText = 'color:var(--muted2); font-size:12px; margin-top:12px; word-break:break-all;';
    url.textContent = `🔗 ${active.click_url}`;
    textWrap.appendChild(url);
    
    layout.appendChild(textWrap);
    previewCard.appendChild(layout);
    
    const actions = createEl('div');
    actions.style.cssText = 'display:flex; gap:12px; margin-top:20px; padding-top:20px; border-top:1px solid var(--stroke);';
    
    const editBtn = createEl('button', 'btn');
    editBtn.textContent = '✏️ Edit';
    editBtn.addEventListener('click', () => openDrawer('Edit active ad', (body) => renderAdEditor(body, active, () => renderRoute('ads'))));
    actions.appendChild(editBtn);
    
    const turnOffBtn = createEl('button', 'btn btnDanger');
    turnOffBtn.textContent = '🔴 Turn Off';
    turnOffBtn.title = 'Stop showing this ad to users';
    turnOffBtn.addEventListener('click', async () => {
      if (!confirm('Turn off this ad? Users will stop seeing it.')) return;
      try {
        await apiJson('/admin/ad', { method: 'DELETE' });
        toast('ok', 'Ad turned off', 'No ad is currently active');
        await renderRoute('ads');
      } catch (_) {
        toast('err', 'Failed', 'Please try again');
      }
    });
    actions.appendChild(turnOffBtn);
    
    previewCard.appendChild(actions);
    activeSection.appendChild(previewCard);
  } else {
    // No active ad
    const emptyCard = createEl('div', 'card');
    emptyCard.style.cssText = 'padding:40px; text-align:center; border:2px dashed var(--stroke);';
    const emptyText = createEl('div');
    emptyText.style.cssText = 'color:var(--muted); font-size:15px;';
    emptyText.textContent = 'No ad is currently active';
    emptyCard.appendChild(emptyText);
    const emptyHint = createEl('div');
    emptyHint.style.cssText = 'color:var(--muted2); font-size:13px; margin-top:8px;';
    emptyHint.textContent = 'Click "Create New Ad" above to get started';
    emptyCard.appendChild(emptyHint);
    activeSection.appendChild(emptyCard);
  }
  
  root.appendChild(activeSection);

  // === OLD ADS SECTION ===
  if (allAds.length > 0) {
    const oldSection = createEl('div');
    oldSection.style.marginTop = '32px';
    
    const oldHeader = createEl('div');
    oldHeader.style.cssText = 'display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;';
    const oldTitle = createEl('div');
    oldTitle.style.cssText = 'font-size:18px; font-weight:700;';
    oldTitle.textContent = `📦 Saved Ads (${allAds.length})`;
    oldHeader.appendChild(oldTitle);
    
    const deleteAllBtn = createEl('button', 'btn btnDanger');
    deleteAllBtn.textContent = '🗑️ Delete All';
    deleteAllBtn.addEventListener('click', async () => {
      if (!confirm(`Delete all ${allAds.length} saved ads? This cannot be undone.`)) return;
      try {
        for (const ad of allAds) {
          await apiJson(`/admin/ad?id=${encodeURIComponent(ad.id)}`, { method: 'DELETE' });
        }
        toast('ok', 'All ads deleted', `${allAds.length} ads removed`);
        await renderRoute('ads');
      } catch (err) {
        toast('err', 'Delete failed', 'Some ads could not be deleted');
      }
    });
    oldHeader.appendChild(deleteAllBtn);
    oldSection.appendChild(oldHeader);
    
    // Filter input
    const filterWrap = createEl('div');
    filterWrap.style.marginBottom = '16px';
    const filterInput = createEl('input', 'input');
    filterInput.placeholder = '🔍 Search ads by title...';
    filterWrap.appendChild(filterInput);
    oldSection.appendChild(filterWrap);
    
    const listWrap = createEl('div');
    listWrap.style.cssText = 'display:grid; gap:16px;';
    
    function renderOldAds(filter) {
      listWrap.innerHTML = '';
      const query = String(filter || '').toLowerCase();
      const filtered = allAds.filter(a => !query || String(a.title || '').toLowerCase().includes(query));
      
      if (filtered.length === 0) {
        const empty = createEl('div');
        empty.style.cssText = 'color:var(--muted); padding:20px; text-align:center;';
        empty.textContent = query ? 'No ads match your search' : 'No saved ads';
        listWrap.appendChild(empty);
        return;
      }
      
      for (const ad of filtered) {
        const card = createEl('div', 'card');
        card.style.cssText = 'padding:20px;';
        
        // Badge at top
        const badge = createEl('div', 'badge badgeMuted');
        badge.textContent = adTargetingBadge(ad).text;
        card.appendChild(badge);
        
        // Horizontal layout: image left, text right
        const layout = createEl('div');
        layout.style.cssText = 'display:flex; gap:16px; align-items:flex-start; margin-top:12px;';
        
        // Image on the left
        if (ad.image_url) {
          const imgWrap = createEl('div');
          imgWrap.style.cssText = 'width:80px; height:80px; flex-shrink:0; border-radius:8px; overflow:hidden; background:var(--panel2); display:flex; align-items:center; justify-content:center;';
          const img = createEl('img');
          img.src = ad.image_url;
          img.style.cssText = 'max-width:100%; max-height:100%; object-fit:contain;';
          imgWrap.appendChild(img);
          layout.appendChild(imgWrap);
        } else {
          // Placeholder if no image
          const placeholder = createEl('div');
          placeholder.style.cssText = 'width:80px; height:80px; flex-shrink:0; border-radius:8px; background:var(--panel2); display:flex; align-items:center; justify-content:center; color:var(--muted); font-size:24px;';
          placeholder.textContent = '📷';
          layout.appendChild(placeholder);
        }
        
        // Text content on the right
        const textWrap = createEl('div');
        textWrap.style.flex = '1';
        
        const title = createEl('div');
        title.style.cssText = 'font-size:16px; font-weight:600;';
        title.textContent = ad.title;
        textWrap.appendChild(title);
        
        const text = createEl('div');
        text.style.cssText = 'color:var(--muted); font-size:14px; margin-top:6px; line-height:1.4;';
        text.textContent = ad.text;
        textWrap.appendChild(text);
        
        layout.appendChild(textWrap);
        card.appendChild(layout);
        
        // Actions
        const actions = createEl('div');
        actions.style.cssText = 'display:flex; flex-direction:column; gap:8px; min-width:160px;';
        
        const activateBtn = createEl('button', 'btn btnPrimary');
        activateBtn.textContent = '✅ Activate';
        activateBtn.title = 'Make this the active ad';
        activateBtn.addEventListener('click', async () => {
          try {
            await apiJson('/admin/ad', { method: 'PUT', body: JSON.stringify({...ad, active: true}) });
            toast('ok', 'Ad activated!', 'Users will now see this ad');
            await renderRoute('ads');
          } catch (_) {
            toast('err', 'Failed', 'Could not activate ad');
          }
        });
        actions.appendChild(activateBtn);
        
        const editBtn = createEl('button', 'btn');
        editBtn.textContent = '✏️ Edit';
        editBtn.addEventListener('click', () => openDrawer('Edit ad', (body) => renderAdEditor(body, ad, () => renderRoute('ads'))));
        actions.appendChild(editBtn);
        
        card.appendChild(actions);
        listWrap.appendChild(card);
      }
    }
    
    filterInput.addEventListener('input', () => renderOldAds(filterInput.value));
    renderOldAds('');
    
    oldSection.appendChild(listWrap);
    root.appendChild(oldSection);
  }
}

function updateRuleCard(rule, { onEdit, onToggle, onDelete } = {}) {
  const c = createEl('div', 'card previewCard');
  const header = createEl('div', 'cardHeader');
  const left = createEl('div');

  const badge = createEl('div', 'badge badgeMuted');
  badge.textContent = `v${String(rule.version || '')}`;
  left.appendChild(badge);

  const title = createEl('div', 'previewTitle');
  title.textContent = String(rule.title || 'Update');
  left.appendChild(title);

  const sub = createEl('div', 'previewText');
  const target = updateBadge(rule.targeting_mode, rule.target_countries);
  sub.textContent = `${target} • ${rule.enabled === false ? 'Disabled' : 'Enabled'}`;
  left.appendChild(sub);

  header.appendChild(left);
  c.appendChild(header);

  const toggleRow = createEl('div', 'toggleRow');
  const tLabel = createEl('div');
  tLabel.style.color = 'var(--muted)';
  tLabel.style.fontSize = '13px';
  tLabel.textContent = 'Enabled';
  const toggle = createEl('div', `toggle ${rule.enabled === false ? '' : 'isOn'}`.trim());
  const knob = createEl('div', 'toggleKnob');
  toggle.appendChild(knob);
  toggle.addEventListener('click', () => onToggle && onToggle());
  toggleRow.appendChild(tLabel);
  toggleRow.appendChild(toggle);
  c.appendChild(toggleRow);

  const actions = createEl('div', 'cardActions');
  const edit = createEl('button', 'btn');
  edit.type = 'button';
  edit.textContent = 'Edit';
  edit.addEventListener('click', () => onEdit && onEdit());
  actions.appendChild(edit);

  const del = createEl('button', 'btn btnDanger');
  del.type = 'button';
  del.textContent = 'Delete';
  del.addEventListener('click', () => onDelete && onDelete());
  actions.appendChild(del);
  c.appendChild(actions);
  return c;
}

async function renderUpdates(root) {
  root.innerHTML = '';
  const top = createEl('div', 'grid');

  // #region agent log
  try {
    fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'control.entry.js:renderUpdates',message:'renderUpdates entered',data:{href:String(window.location.href)},timestamp:Date.now(),sessionId:'debug-session',runId:'updates-502-pre',hypothesisId:'H_UI_0'})}).catch(()=>{});
  } catch (_) {}
  // #endregion

  const headCard = createEl('div', 'card chart');
  const head = createEl('div', 'cardHeader');
  const left = createEl('div');
  const tt = createEl('div', 'cardTitle');
  tt.textContent = 'Updates';
  const ss = createEl('div', 'cardSub');
  ss.textContent = 'Create and manage update prompts';
  left.appendChild(tt);
  left.appendChild(ss);
  head.appendChild(left);
  const createBtn = createEl('button', 'btn btnPrimary');
  createBtn.type = 'button';
  createBtn.textContent = 'Create update';
  createBtn.addEventListener('click', () => openDrawer('Create update', (body) => renderUpdateEditor(body, null, { onSaved: () => renderRoute('updates') })));
  head.appendChild(createBtn);
  headCard.appendChild(head);
  top.appendChild(headCard);
  root.appendChild(top);

  const data = await apiJson('/admin/updates', { method: 'GET' });
  const rules = Array.isArray(data.updates) ? data.updates : [];

  const list = createEl('div', 'cardsRow');
  list.style.marginTop = '12px';

  if (!rules.length) {
    const empty = createEl('div', 'card');
    empty.innerHTML = `<div class="cardHeader"><div><div class="cardTitle">No updates yet</div><div class="cardSub">Create an update to inform users about new versions</div></div></div>`;
    root.appendChild(empty);
    return;
  }

  for (const r of rules) {
    const cardEl = updateRuleCard(r, {
      onEdit: () => openDrawer('Edit update', (body) => renderUpdateEditor(body, r, { onSaved: () => renderRoute('updates') })),
      onToggle: async () => {
        try {
          const payload = { ...r, enabled: r.enabled === false ? true : false };
          await apiJson('/admin/updates', { method: 'PUT', body: JSON.stringify(payload) });
          toast('ok', 'Saved', 'Update rule updated.');
          await renderRoute('updates');
        } catch (_) {
          toast('err', 'Update failed', 'Please try again.');
        }
      },
      onDelete: async () => {
        if (!confirm('Delete this update rule?')) return;
        try {
          await apiJson(`/admin/updates?id=${encodeURIComponent(r.id)}`, { method: 'DELETE' });
          toast('ok', 'Deleted', 'Update rule removed.');
          await renderRoute('updates');
        } catch (_) {
          toast('err', 'Delete failed', 'Please try again.');
        }
      }
    });
    list.appendChild(cardEl);
  }

  root.appendChild(list);
}

function renderFiltersRow({ rangeDays, setRangeDays, eventType, setEventType, country, setCountry, granularity, setGranularity }) {
  const row = createEl('div', 'card');
  const head = createEl('div', 'cardHeader');
  const left = createEl('div');
  const tt = createEl('div', 'cardTitle');
  tt.textContent = 'Filters';
  const ss = createEl('div', 'cardSub');
  ss.textContent = 'Adjust what you want to see';
  left.appendChild(tt);
  left.appendChild(ss);
  head.appendChild(left);
  row.appendChild(head);

  const grid = createEl('div', 'formGrid');

  const field = (label, el, cls) => {
    const w = createEl('div', `field ${cls || ''}`.trim());
    const l = createEl('div', 'label');
    l.textContent = label;
    w.appendChild(l);
    w.appendChild(el);
    return w;
  };

  const rangeSel = document.createElement('select');
  rangeSel.className = 'select';
  rangeSel.innerHTML = `<option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>`;
  rangeSel.value = String(rangeDays);
  rangeSel.addEventListener('change', () => setRangeDays(clamp(Number(rangeSel.value || 30), 7, 180)));
  grid.appendChild(field('Date range', rangeSel, 'half'));

  const granSel = document.createElement('select');
  granSel.className = 'select';
  granSel.innerHTML = `<option value="daily">Daily</option><option value="hourly">Hourly</option>`;
  granSel.value = granularity;
  granSel.addEventListener('change', () => setGranularity(granSel.value === 'hourly' ? 'hourly' : 'daily'));
  grid.appendChild(field('Granularity', granSel, 'half'));

  const eventSel = document.createElement('select');
  eventSel.className = 'select';
  eventSel.innerHTML = `
    <option value="app_open">App opens</option>
    <option value="ad_shown">Ad impressions</option>
    <option value="ad_clicked">Ad clicks</option>
    <option value="update_shown">Update prompts shown</option>
    <option value="update_clicked">Update clicks</option>
  `;
  eventSel.value = eventType;
  eventSel.addEventListener('change', () => setEventType(eventSel.value));
  grid.appendChild(field('Event', eventSel));

  const countryIn = document.createElement('input');
  countryIn.className = 'input';
  countryIn.placeholder = 'All countries';
  countryIn.value = country || '';
  countryIn.addEventListener('input', () => setCountry(countryIn.value.trim().toUpperCase().slice(0, 2)));
  grid.appendChild(field('Country (optional)', countryIn, 'half'));

  row.appendChild(grid);
  return row;
}

async function fetchInsights(granularity, days, eventType, country) {
  const qs = new URLSearchParams();
  qs.set('granularity', granularity);
  qs.set('days', String(days));
  qs.set('event_type', eventType);
  if (country && /^[A-Z]{2}$/.test(country)) qs.set('country', country);
  return await apiJson(`/admin/insights?${qs.toString()}`, { method: 'GET' });
}

function renderInsightsCharts(root, { series, countriesTop, compareA, compareB, eventLabel }) {
  const grid = createEl('div', 'grid');

  // KPI cards for the selected event
  const today = series[series.length - 1]?.y || 0;
  const prev = series[series.length - 2]?.y || 0;
  grid.appendChild(kpiCard(`${eventLabel} today`, fmtNumber(today), trendFrom(today, prev)));

  const sum = series.reduce((a, p) => a + (Number(p.y) || 0), 0);
  const avg = series.length ? Math.round(sum / series.length) : 0;
  grid.appendChild(kpiCard(`${eventLabel} average`, fmtNumber(avg), trendFrom(compareA, compareB)));

  const totalCard = createEl('div', 'card kpi');
  totalCard.innerHTML = `<div class="cardHeader"><div><div class="cardTitle">${eventLabel} total</div><div class="cardSub">Selected date range</div></div></div>`;
  const val = createEl('div', 'kpiValue');
  val.textContent = fmtNumber(sum);
  totalCard.appendChild(val);
  const meta = createEl('div', 'kpiMeta');
  const hint = createEl('div');
  hint.style.color = 'var(--muted)';
  hint.style.fontSize = '12px';
  hint.textContent = 'Aggregated counts only';
  meta.appendChild(hint);
  totalCard.appendChild(meta);
  grid.appendChild(totalCard);

  const line = createEl('div', 'card chart');
  line.innerHTML = `<div class="cardHeader"><div><div class="cardTitle">Trend</div><div class="cardSub">Over time</div></div></div>`;
  const canvas = createEl('div', 'chartCanvas tall');
  line.appendChild(canvas);
  grid.appendChild(line);

  const bars = createEl('div', 'card chart half');
  bars.innerHTML = `<div class="cardHeader"><div><div class="cardTitle">Top countries</div><div class="cardSub">Where activity is coming from</div></div></div>`;
  const barsCanvas = createEl('div', 'chartCanvas');
  bars.appendChild(barsCanvas);
  grid.appendChild(bars);

  root.appendChild(grid);

  requestAnimationFrame(() => {
    renderLineChart(canvas, series);
    renderBarChart(barsCanvas, countriesTop);
  });
}

async function renderInsights(root) {
  root.innerHTML = '';
  let rangeDays = clamp(Number($('rangeSelect').value || 30), 7, 180);
  let granularity = 'daily';
  let eventType = 'app_open';
  let country = '';

  const container = createEl('div');
  root.appendChild(container);

  const rerender = async () => {
    container.innerHTML = '';
    const filters = renderFiltersRow({
      rangeDays,
      setRangeDays: (v) => { rangeDays = v; rerender(); },
      eventType,
      setEventType: (v) => { eventType = v; rerender(); },
      country,
      setCountry: (v) => { country = v; },
      granularity,
      setGranularity: (v) => { granularity = v; rerender(); }
    });
    container.appendChild(filters);

    const loading = createEl('div', 'card');
    loading.innerHTML = `<div class="cardHeader"><div><div class="cardTitle">Loading</div><div class="cardSub">Fetching insights…</div></div></div>`;
    container.appendChild(loading);

    try {
      const data = await fetchInsights(granularity, rangeDays, eventType, country);
      // Build a daily-like series even for hourly by using bucket_start key
      const keyField = granularity === 'hourly' ? 'bucket_start' : 'day';
      const seriesMap = new Map();
      for (const r of (Array.isArray(data.rows) ? data.rows : [])) {
        const k = String(r[keyField] || '').slice(0, 13); // YYYY-MM-DDTHH
        const v = Number(r.count || 0);
        if (!k) continue;
        seriesMap.set(k, (seriesMap.get(k) || 0) + (Number.isFinite(v) ? v : 0));
      }

      let series = [];
      if (granularity === 'daily') {
        const totalsMap = sumByDayTotals(data.totals, eventType);
        series = normalizeDateDays(totalsMap, rangeDays);
      } else {
        // For hourly, just sort keys we have and take most recent N buckets
        const keys = Array.from(seriesMap.keys()).sort();
        const tail = keys.slice(-Math.min(keys.length, 24 * clamp(rangeDays, 1, 14)));
        series = tail.map(k => ({ x: k, y: seriesMap.get(k) || 0 }));
      }

      const eventLabels = {
        app_open: 'App opens',
        ad_shown: 'Ad impressions',
        ad_clicked: 'Ad clicks',
        update_shown: 'Update prompts',
        update_clicked: 'Update clicks'
      };
      const eventLabel = eventLabels[eventType] || 'Events';

      const top = topCountries(data.rows, 6);
      container.removeChild(loading);

      // Compare last 7 vs previous 7 for the average KPI trend
      const last7 = series.slice(-7).reduce((a, p) => a + (Number(p.y) || 0), 0);
      const prev7 = series.slice(-14, -7).reduce((a, p) => a + (Number(p.y) || 0), 0);
      renderInsightsCharts(container, { series, countriesTop: top, compareA: last7, compareB: prev7, eventLabel });
    } catch (e) {
      container.removeChild(loading);
      const err = createEl('div', 'card');
      err.innerHTML = `<div class="cardHeader"><div><div class="cardTitle">Couldn’t load insights</div><div class="cardSub">Please try again.</div></div></div>`;
      container.appendChild(err);
    }
  };

  await rerender();
}

async function renderSystem(root) {
  root.innerHTML = '';
  const grid = createEl('div', 'grid');

  async function check(name, fn) {
    try {
      const start = Date.now();
      const result = await fn();
      const ms = Date.now() - start;
      return { name, ok: true, ms, result };
    } catch (e) {
      return { name, ok: false, ms: null, error: String(e?.message || e) };
    }
  }

  const checks = await Promise.all([
    check('Admin session', async () => await apiJson('/admin/state', { method: 'GET' })),
    check('Insights', async () => await apiJson('/admin/insights?granularity=daily&days=7&event_type=app_open', { method: 'GET' })),
    check('Public config', async () => await fetch('/config?app_version=1.0.0', { headers: { 'Cache-Control': 'no-cache' } }).then(r => {
      if (!r.ok) throw new Error(`http_${r.status}`);
      return r.json();
    }))
  ]);

  for (const c of checks) {
    const cardEl = createEl('div', 'card kpi');
    const head = createEl('div', 'cardHeader');
    const left = createEl('div');
    const tt = createEl('div', 'cardTitle');
    tt.textContent = c.name;
    const ss = createEl('div', 'cardSub');
    ss.textContent = c.ok ? `Healthy • ${c.ms}ms` : 'Needs attention';
    left.appendChild(tt);
    left.appendChild(ss);
    head.appendChild(left);

    const badge = createEl('div', `badge ${c.ok ? 'badgeGood' : ''}`.trim());
    badge.textContent = c.ok ? 'OK' : 'Error';
    head.appendChild(badge);
    cardEl.appendChild(head);

    const val = createEl('div', 'previewText');
    val.style.marginTop = '12px';
    val.style.color = 'var(--muted)';
    val.textContent = c.ok ? 'Running normally.' : 'Please sign in again or try refreshing.';
    cardEl.appendChild(val);
    grid.appendChild(cardEl);
  }

  // Friendly configuration summary (no JSON)
  try {
    const state = await apiJson('/admin/state', { method: 'GET' });
    const ad = state?.state?.ad || null;
    const upd = Array.isArray(state?.state?.updates) ? state.state.updates : [];

    const summary = createEl('div', 'card chart');
    summary.innerHTML = `<div class="cardHeader"><div><div class="cardTitle">Configuration</div><div class="cardSub">What the app will receive (filtered per country and version)</div></div></div>`;

    const rows = createEl('div');
    rows.style.marginTop = '12px';
    rows.style.display = 'grid';
    rows.style.gridTemplateColumns = 'repeat(12, minmax(0,1fr))';
    rows.style.gap = '12px';

    const adCard = createEl('div', 'card');
    adCard.style.gridColumn = 'span 12';
    adCard.innerHTML = `<div class="cardHeader"><div><div class="cardTitle">Active ad</div><div class="cardSub">${ad ? 'Enabled' : 'None active'}</div></div></div>`;
    if (ad) adCard.appendChild(adPreviewCard(ad));
    rows.appendChild(adCard);

    const upCard = createEl('div', 'card');
    upCard.style.gridColumn = 'span 12';
    upCard.innerHTML = `<div class="cardHeader"><div><div class="cardTitle">Update rules</div><div class="cardSub">${upd.length ? `${upd.length} configured` : 'None configured'}</div></div></div>`;
    if (upd.length) {
      const list = createEl('div', 'cardsRow');
      list.style.marginTop = '12px';
      for (const r of upd.slice(0, 4)) {
        const mini = createEl('div', 'card previewCard');
        const b = createEl('div', 'badge badgeMuted');
        b.textContent = `v${String(r.version || '')}`;
        mini.appendChild(b);
        const t = createEl('div', 'previewTitle');
        t.textContent = String(r.title || 'Update');
        mini.appendChild(t);
        const s = createEl('div', 'previewText');
        s.textContent = updateBadge(r.targeting_mode, r.target_countries);
        mini.appendChild(s);
        list.appendChild(mini);
      }
      upCard.appendChild(list);
    }
    rows.appendChild(upCard);

    summary.appendChild(rows);
    grid.appendChild(summary);
  } catch (_) {
    // ignore
  }

  root.appendChild(grid);
}

async function renderPlaceholder(root, title, sub) {
  root.innerHTML = '';
  const c = card(title, sub);
  const p = createEl('div');
  p.style.marginTop = '12px';
  p.style.color = 'var(--muted)';
  p.style.fontSize = '13px';
  p.textContent = 'Building this view next…';
  c.appendChild(p);
  root.appendChild(c);
}

// Track current render to prevent race conditions
let currentRenderToken = 0;
let __didInitialRouteRender = false;

async function renderRoute(route, params = null, opts = {}) {
  const root = $('routeRoot');
  
  // Generate unique token for this render
  const myToken = ++currentRenderToken;
  
  setActiveNav(route);
  setTopbar(route);

  const preserveExplicit = opts && Object.prototype.hasOwnProperty.call(opts, 'preserve');
  // Default behavior:
  // - First render: show loading skeleton (preserve=false)
  // - Subsequent renders (nav/refresh): keep current UI visible and swap when ready (preserve=true)
  const preserve = preserveExplicit ? Boolean(opts.preserve) : Boolean(__didInitialRouteRender);
  if (!preserve) {
    root.innerHTML = '<div style="padding:40px; text-align:center; color:var(--muted);">Loading...</div>';
  } else {
    setRouteBusy(root, true);
  }

  // #region agent log
  try {
    fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'control.entry.js:renderRoute',message:'route render start',data:{route,preserve,existingChildren:root.childElementCount},timestamp:Date.now(),sessionId:'debug-session',runId:'admin-refresh-v1',hypothesisId:'H_NAV_1'})}).catch(()=>{});
  } catch (_) {}
  // #endregion
  const t0 = Date.now();

  const rangeDays = clamp(Number($('rangeSelect').value || 30), 7, 180);
  
  // Render into a temporary container to avoid clearing current UI.
  const tmp = document.createElement('div');
  tmp.style.minHeight = '1px';

  // Render (async operation)
  if (route === 'dashboard') await renderDashboard(tmp, rangeDays, params);
  else if (route === 'ads') await renderAds(tmp);
  else if (route === 'updates') await renderUpdates(tmp);
  else await renderDashboard(tmp, rangeDays, params);

  // Check if we're still the current route
  
  if (myToken !== currentRenderToken) {
    // User already navigated away - discard this render
    if (preserve) setRouteBusy(root, false);
    return;
  }

  // Swap in new content atomically
  try {
    const frag = document.createDocumentFragment();
    while (tmp.firstChild) frag.appendChild(tmp.firstChild);
    root.innerHTML = '';
    root.appendChild(frag);
  } catch (_) {
    root.innerHTML = '';
    root.appendChild(tmp);
  }
  if (preserve) setRouteBusy(root, false);

  // #region agent log
  try {
    fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'control.entry.js:renderRoute',message:'route render swapped',data:{route,preserve,ms:(Date.now()-t0),newChildren:root.childElementCount},timestamp:Date.now(),sessionId:'debug-session',runId:'admin-refresh-v1',hypothesisId:'H_NAV_2'})}).catch(()=>{});
  } catch (_) {}
  // #endregion

  __didInitialRouteRender = true;
}

function wireDrawer() {
  const overlay = $('overlay');
  const close = $('drawerClose');
  close.addEventListener('click', () => { overlay.hidden = true; });
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.hidden = true;
  });
}

function wire() {
  wireDrawer();
  $('refreshBtn').addEventListener('click', async () => {
    try {
      await renderRoute(routeFromHash(), null, { preserve: true });
      toast('ok', 'Refreshed', 'Data is up to date.');
    } catch (e) {
      if (String(e.message || '') === 'unauthorized') return gotoLogin();
      toast('err', 'Refresh failed', 'Please try again.');
    }
  });
  $('rangeSelect').addEventListener('change', () => { renderRoute(routeFromHash(), null, { preserve: true }).catch(() => {}); });
  window.addEventListener('hashchange', () => { renderRoute(routeFromHash(), null, { preserve: true }).catch(() => {}); });
}

async function boot() {
  wire();
  await assertAuthed();
  showApp();
  if (!window.location.hash) window.location.hash = '#/dashboard';
  try {
    await renderRoute(routeFromHash());
  } catch (e) {
    if (String(e.message || '') === 'unauthorized') return gotoLogin();
    toast('err', 'Unable to load', 'Please refresh the page.');
  }
}

async function logout() {
  try {
    await apiJson('/admin/logout', { method: 'POST', body: JSON.stringify({}) });
    // Clear any client state
    window.location.href = '/_/control/login.html';
  } catch (_) {
    // Even if logout fails, redirect to login
    window.location.href = '/_/control/login.html';
  }
}

function wireLogout() {
  const btn = $('logoutBtn');
  if (btn) {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      logout();
    });
  }
}

boot();
wireLogout();

