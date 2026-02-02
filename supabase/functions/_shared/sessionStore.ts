import { query } from './db.ts';

let __sessionsInited = false;
let __sessionsInitPromise: Promise<void> | null = null;

export async function initSessionsTable() {
  await query(
    `
    CREATE TABLE IF NOT EXISTS public.onetv_sessions (
      session_id TEXT PRIMARY KEY,
      country TEXT,
      app_version TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    
    CREATE INDEX IF NOT EXISTS idx_sessions_status_last_seen 
      ON public.onetv_sessions(status, last_seen DESC);
  `,
    []
  );
}

async function ensureSessionsTable() {
  if (__sessionsInited) return;
  if (__sessionsInitPromise) return await __sessionsInitPromise;
  __sessionsInitPromise = (async () => {
    await initSessionsTable();
    __sessionsInited = true;
  })();
  try {
    await __sessionsInitPromise;
  } finally {
    __sessionsInitPromise = null;
  }
}

export async function markSessionActive(sessionId: string, country: string, appVersion: string) {
  await ensureSessionsTable();
  await query(
    `
    INSERT INTO public.onetv_sessions (session_id, country, app_version, status, last_seen, created_at)
    VALUES ($1, $2, $3, 'active', NOW(), NOW())
    ON CONFLICT (session_id) 
    DO UPDATE SET 
      status = 'active',
      last_seen = NOW(),
      country = EXCLUDED.country,
      app_version = EXCLUDED.app_version
  `,
    [sessionId, country, appVersion]
  );
}

export async function markSessionInactive(sessionId: string) {
  await ensureSessionsTable();
  await query(
    `
    UPDATE public.onetv_sessions
    SET status = 'inactive', last_seen = NOW()
    WHERE session_id = $1
  `,
    [sessionId]
  );
}

export async function getActiveSessionCount() {
  await ensureSessionsTable();
  const result = await query(
    `
    SELECT COUNT(*)::int AS count
    FROM public.onetv_sessions
    WHERE status = 'active' 
      AND last_seen >= NOW() - INTERVAL '2 minutes'
  `,
    []
  );
  return (result.rows[0] as { count?: number })?.count || 0;
}

export async function cleanupOldSessions() {
  await query(
    `
    DELETE FROM public.onetv_sessions
    WHERE last_seen < NOW() - INTERVAL '24 hours'
  `,
    []
  );
}
