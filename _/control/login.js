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

async function login(email, password) {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    },
    body: JSON.stringify({ email, password })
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
  const input = document.getElementById('password');
  const btn = document.getElementById('submit');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMsg('');
    btn.disabled = true;
    const prev = btn.textContent;
    btn.textContent = 'Signing in…';
    try {
      await login(email.value, input.value);
      // Cookie is HttpOnly; we just navigate.
      window.location.href = '/_/control/';
    } catch (err) {
      const m = String(err?.message || err);
      showMsg(m === 'unauthorized' ? 'Incorrect password. Please try again.' : `Couldn't sign in. Please try again.`);
    } finally {
      btn.disabled = false;
      btn.textContent = prev;
    }
  });
}

wire();

