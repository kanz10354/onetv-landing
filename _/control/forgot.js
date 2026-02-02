function showMsg(text) {
  const el = document.getElementById('msg');
  if (!text) {
    el.hidden = true;
    el.textContent = '';
    return;
  }
  el.hidden = false;
  el.textContent = text;
}

async function requestReset(email) {
  const res = await fetch('/api/admin/request-reset', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    },
    body: JSON.stringify({ email })
  });
  const txt = await res.text();
  let body = {};
  try { body = txt ? JSON.parse(txt) : {}; } catch (_) {}
  if (!res.ok) throw new Error(body?.error || `http_${res.status}`);
  return body;
}

function wire() {
  const form = document.getElementById('form');
  const email = document.getElementById('email');
  const btn = document.getElementById('submit');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMsg('');
    btn.disabled = true;
    const prev = btn.textContent;
    btn.textContent = 'Sending…';
    try {
      await requestReset(email.value);
      showMsg('If this email is registered, you’ll receive a reset link shortly.');
    } catch (_) {
      showMsg('If this email is registered, you’ll receive a reset link shortly.');
    } finally {
      btn.disabled = false;
      btn.textContent = prev;
    }
  });
}

wire();

