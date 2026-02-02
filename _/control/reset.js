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

function getToken() {
  const u = new URL(window.location.href);
  return u.searchParams.get('token') || '';
}

async function resetPassword(token, newPassword) {
  const res = await fetch('/api/admin/reset', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    },
    body: JSON.stringify({ token, new_password: newPassword })
  });
  const txt = await res.text();
  let body = {};
  try { body = txt ? JSON.parse(txt) : {}; } catch (_) {}
  if (!res.ok) throw new Error(body?.error || `http_${res.status}`);
  return body;
}

function wire() {
  const form = document.getElementById('form');
  const pw1 = document.getElementById('pw1');
  const pw2 = document.getElementById('pw2');
  const btn = document.getElementById('submit');

  const token = getToken();
  if (!token) {
    showMsg('This reset link is missing a token.');
    btn.disabled = true;
    return;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMsg('');
    if (pw1.value !== pw2.value) {
      showMsg('Passwords do not match.');
      return;
    }
    btn.disabled = true;
    const prev = btn.textContent;
    btn.textContent = 'Updating…';
    try {
      await resetPassword(token, pw1.value);
      showMsg('Password updated. You can now sign in.');
      setTimeout(() => { window.location.href = '/_/control/login.html'; }, 800);
    } catch (err) {
      const m = String(err?.message || err);
      showMsg(m === 'token_expired' ? 'This reset link has expired. Request a new one.' : 'Couldn’t update password. Please try again.');
    } finally {
      btn.disabled = false;
      btn.textContent = prev;
    }
  });
}

wire();

