import { toNetlifyEvent, fromNetlifyResult } from '../_shared/adapter.ts';
import { json, noContent } from '../_shared/response.ts';
import { query } from '../_shared/db.ts';
import { requireAdminSessionDb, clearCookieHeader, ADMIN_SECURITY_HEADERS } from '../_shared/adminAuthDb.ts';
import { sha256Base64Url } from '../_shared/crypto.ts';

async function handler(event: Awaited<ReturnType<typeof toNetlifyEvent>>) {
  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' }, ADMIN_SECURITY_HEADERS);

  try {
    const auth = await requireAdminSessionDb(event);
    if (auth.ok) {
      const tokenHash = await sha256Base64Url(auth.token);
      await query(
        `UPDATE public.onetv_admin_sessions
         SET revoked_at = now()
         WHERE session_token_hash = $1 AND revoked_at IS NULL`,
        [tokenHash]
      );
    }
  } catch (_) {}

  return json(200, { ok: true }, { ...ADMIN_SECURITY_HEADERS, 'Set-Cookie': clearCookieHeader() });
}

Deno.serve(async (req) => fromNetlifyResult(await handler(await toNetlifyEvent(req))));
