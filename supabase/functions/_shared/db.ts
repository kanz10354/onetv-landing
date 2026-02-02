import { Pool } from 'https://deno.land/x/postgres@v0.17.0/mod.ts';
import { getFirstEnv, getEnv } from './env.ts';

function toInt(n: unknown, fallback: number) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.trunc(v);
}

function getDbUrl() {
  return getFirstEnv([
    'ONETV_DATABASE_URL',
    'SUPABASE_DATABASE_URL',
    'SUPABASE_DB_URL',
    'DATABASE_URL'
  ]);
}

let __pool: Pool | null = null;

export function getPool() {
  if (__pool) return __pool;
  const connectionString = getDbUrl();
  if (!connectionString) throw new Error('missing_database_url');
  const max = toInt(getEnv('ONETV_PG_POOL_MAX', '2'), 2);
  __pool = new Pool(connectionString, max, true);
  return __pool;
}

export async function query(text: string, params: unknown[] = []) {
  const pool = getPool();
  const client = await pool.connect();
  try {
    const res = await client.queryObject(text, params);
    return { rows: res.rows };
  } finally {
    client.release();
  }
}

export async function withClient<T>(
  fn: (client: { query: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }> }) => Promise<T>
): Promise<T> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    const wrapper = {
      query: (sql: string, params: unknown[] = []) => client.queryObject(sql, params)
    };
    return await fn(wrapper);
  } finally {
    client.release();
  }
}
