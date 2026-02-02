import { toNetlifyEvent, fromNetlifyResult } from '../_shared/adapter.ts';
import { json, noContent } from '../_shared/response.ts';
import { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } from '../_shared/adminAuthDb.ts';
import { initSessionsTable } from '../_shared/sessionStore.ts';

async function handler(event: Awaited<ReturnType<typeof toNetlifyEvent>>) {
  const auth = await requireAdminSessionDb(event);
  if (!auth.ok) return auth.response;

  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' }, ADMIN_SECURITY_HEADERS);

  try {
    await initSessionsTable();
    return json(200, { ok: true, message: 'Sessions table initialized successfully' }, ADMIN_SECURITY_HEADERS);
  } catch (error) {
    console.error('[admin-init-sessions] Error:', error);
    return json(500, { error: 'server_error', message: String((error as { message?: string })?.message || '') }, ADMIN_SECURITY_HEADERS);
  }
}

Deno.serve(async (req) => fromNetlifyResult(await handler(await toNetlifyEvent(req))));
