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
  const res = await fetch('/admin/login', {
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
    // #region agent log
    fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'login.js:34',message:'Login form submitted',data:{email:email.value},timestamp:Date.now(),sessionId:'debug-session',runId:'auth-test',hypothesisId:'A3'})}).catch(()=>{});
    // #endregion
    try {
      await login(email.value, input.value);
      // #region agent log
      fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'login.js:41',message:'Login successful, redirecting',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'auth-test',hypothesisId:'A3'})}).catch(()=>{});
      // #endregion
      // Cookie is HttpOnly; we just navigate.
      window.location.href = '/_/control/';
    } catch (err) {
      const m = String(err?.message || err);
      // #region agent log
      fetch('http://127.0.0.1:3000/ingest/63a72f2f-7fe4-4fbf-98a0-de90a208a7ce',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'login.js:46',message:'Login failed',data:{error:m},timestamp:Date.now(),sessionId:'debug-session',runId:'auth-test',hypothesisId:'A2'})}).catch(()=>{});
      // #endregion
      showMsg(m === 'unauthorized' ? 'Incorrect password. Please try again.' : `Couldn't sign in. Please try again.`);
    } finally {
      btn.disabled = false;
      btn.textContent = prev;
    }
  });
}

wire();

