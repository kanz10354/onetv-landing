const { Pool } = require('pg');

function toInt(n, fallback) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.trunc(v);
}

function getDbUrl() {
  return String(
    process.env.ONETV_DATABASE_URL ||
      process.env.SUPABASE_DATABASE_URL ||
      process.env.DATABASE_URL ||
      ''
  ).trim();
}

function getPool() {
  if (globalThis.__onetvDbPool) return globalThis.__onetvDbPool;
  const connectionString = getDbUrl();
  if (!connectionString) throw new Error('missing_database_url');

  globalThis.__onetvDbPool = new Pool({
    connectionString,
    max: toInt(process.env.ONETV_PG_POOL_MAX, 2),
    idleTimeoutMillis: toInt(process.env.ONETV_PG_IDLE_TIMEOUT_MS, 10000),
    connectionTimeoutMillis: toInt(process.env.ONETV_PG_CONN_TIMEOUT_MS, 8000),
    ssl: { rejectUnauthorized: false }
  });
  return globalThis.__onetvDbPool;
}

async function query(text, params) {
  const pool = getPool();
  return await pool.query(text, params);
}

async function withClient(fn) {
  const pool = getPool();
  const client = await pool.connect();
  try {
    return await fn(client);
  } finally {
    client.release();
  }
}

exports.getDbUrl = getDbUrl;
exports.getPool = getPool;
exports.query = query;
exports.withClient = withClient;

