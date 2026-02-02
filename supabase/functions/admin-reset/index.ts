import { toNetlifyEvent, fromNetlifyResult } from '../_shared/adapter.ts';
import { json, noContent } from '../_shared/response.ts';
import { query } from '../_shared/db.ts';
import { makeSalt, hashPassword, validatePassword } from '../_shared/adminPassword.ts';
import { sha256Base64Url } from '../_shared/crypto.ts';

function parseJsonBody(event: { body?: string }) {
  try {
    if (!event?.body) return null;
    return JSON.parse(event.body);
  } catch (_) {
    return null;
  }
}

async function handler(event: Awaited<ReturnType<typeof toNetlifyEvent>>) {
  if (event.httpMethod === 'OPTIONS') return noContent(200);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' });

  const body = parseJsonBody(event) || {};
  const token = String(body.token || '').trim();
  const newPassword = String(body.new_password || '');
  if (!token) return json(400, { error: 'missing_token' });
  const vp = validatePassword(newPassword);
  if (!vp.ok) return json(400, { error: vp.error });

  const tokenHash = await sha256Base64Url(token);
  const res = await query(
    `SELECT id, user_id, expires_at, used_at
     FROM public.onetv_admin_password_resets
     WHERE token_hash = $1
     LIMIT 1`,
    [tokenHash]
  );
  const row = res.rows && (res.rows[0] as Record<string, unknown>);
  if (!row) return json(400, { error: 'invalid_token' });
  if (row.used_at) return json(400, { error: 'token_used' });
  if (row.expires_at && new Date(String(row.expires_at)).getTime() <= Date.now()) return json(400, { error: 'token_expired' });

  const salt = makeSalt();
  const hash = await hashPassword(newPassword, salt);

  await query('BEGIN');
  try {
    await query(
      `UPDATE public.onetv_admin_users
       SET password_salt = $2, password_hash = $3, updated_at = now()
       WHERE id = $1`,
      [row.user_id, salt, hash]
    );
    await query(
      `UPDATE public.onetv_admin_password_resets
       SET used_at = now()
       WHERE id = $1`,
      [row.id]
    );
    await query(
      `UPDATE public.onetv_admin_sessions
       SET revoked_at = now()
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [row.user_id]
    );
    await query('COMMIT');
  } catch (e) {
    try {
      await query('ROLLBACK');
    } catch (_) {}
    throw e;
  }

  return json(200, { ok: true });
}

Deno.serve(async (req) => fromNetlifyResult(await handler(await toNetlifyEvent(req))));
