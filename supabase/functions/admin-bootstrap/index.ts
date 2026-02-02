import { toNetlifyEvent, fromNetlifyResult } from '../_shared/adapter.ts';
import { json, noContent } from '../_shared/response.ts';
import { query } from '../_shared/db.ts';
import { normalizeEmail, makeSalt, hashPassword, validatePassword } from '../_shared/adminPassword.ts';

function parseJsonBody(event: { body?: string }) {
  try {
    if (!event?.body) return null;
    return JSON.parse(event.body);
  } catch (_) {
    return null;
  }
}

function getBootstrapToken(headers: Record<string, string>) {
  const h = headers || {};
  const raw = h['x-onetv-bootstrap-token'] || h['X-ONETV-Bootstrap-Token'] || h.authorization || h.Authorization || '';
  const s = String(raw || '').trim();
  if (!s) return '';
  const m = /^bearer\s+(.+)$/i.exec(s);
  return (m ? m[1] : s).trim();
}

async function handler(event: Awaited<ReturnType<typeof toNetlifyEvent>>) {
  if (event.httpMethod === 'OPTIONS') return noContent(200);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' });

  const expected = String(Deno.env.get('ONETV_ADMIN_BOOTSTRAP_TOKEN') || '').trim();
  if (!expected) return json(503, { error: 'bootstrap_not_configured' });

  const got = getBootstrapToken(event.headers || {});
  if (!got || got !== expected) return json(401, { error: 'unauthorized' });

  const countRes = await query(`SELECT count(*)::int AS c FROM public.onetv_admin_users`);
  const c = Number((countRes.rows?.[0] as { c?: number })?.c || 0);

  const body = parseJsonBody(event) || {};
  const email = normalizeEmail(body.email || Deno.env.get('ONETV_ADMIN_EMAIL'));
  const password = String(body.password || '');
  if (!email) return json(400, { error: 'missing_email' });
  const vp = validatePassword(password);
  if (!vp.ok) return json(400, { error: vp.error });

  const salt = makeSalt();
  const hash = await hashPassword(password, salt);
  if (c > 0) {
    const userRes = await query(
      `SELECT id FROM public.onetv_admin_users WHERE email = $1 LIMIT 1`,
      [email]
    );
    const user = userRes.rows?.[0] as { id?: number } | undefined;
    if (!user?.id) return json(409, { error: 'already_initialized' });
    await query(
      `UPDATE public.onetv_admin_users
       SET password_salt = $2, password_hash = $3, updated_at = now()
       WHERE id = $1`,
      [user.id, salt, hash]
    );
    await query(
      `UPDATE public.onetv_admin_sessions
       SET revoked_at = now()
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [user.id]
    );
    return json(200, { ok: true, reset: true });
  }

  await query(
    `INSERT INTO public.onetv_admin_users (email, password_salt, password_hash, created_at, updated_at, disabled)
     VALUES ($1, $2, $3, now(), now(), false)`,
    [email, salt, hash]
  );

  return json(200, { ok: true, created: true });
}

Deno.serve(async (req) => fromNetlifyResult(await handler(await toNetlifyEvent(req))));
