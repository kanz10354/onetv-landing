import { toNetlifyEvent, fromNetlifyResult } from '../_shared/adapter.ts';
import { json, noContent } from '../_shared/response.ts';
import { requireAdminSessionDb, ADMIN_SECURITY_HEADERS } from '../_shared/adminAuthDb.ts';
import { loadAdminStateFromDb } from '../_shared/adminDbStore.ts';

async function handler(event: Awaited<ReturnType<typeof toNetlifyEvent>>) {
  const auth = await requireAdminSessionDb(event);
  if (!auth.ok) return auth.response;

  if (event.httpMethod === 'OPTIONS') return noContent(200, ADMIN_SECURITY_HEADERS);
  if (event.httpMethod !== 'GET') return json(405, { error: 'method_not_allowed' });

  const state = await loadAdminStateFromDb();
  return json(200, { ok: true, state, server_time: new Date().toISOString() }, ADMIN_SECURITY_HEADERS);
}

Deno.serve(async (req) => fromNetlifyResult(await handler(await toNetlifyEvent(req))));
