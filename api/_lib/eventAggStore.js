// Aggregation store abstraction.
// In Milestone A we provide a safe no-op default (no persistence) until DB credentials are configured.

function makeKey(parts) {
  return parts.map((p) => (p === null || p === undefined ? '' : String(p))).join('|');
}

class InMemoryAggStore {
  constructor() {
    this.hourly = new Map();
    this.daily = new Map();
  }

  async incrHourly(row, by = 1) {
    const k = makeKey([
      row.bucket_start,
      row.country,
      row.app_version,
      row.event_type,
      row.ref_type,
      row.ref_id || ''
    ]);
    const v = Number(this.hourly.get(k) || 0) + Number(by || 0);
    this.hourly.set(k, v);
  }

  async incrDaily(row, by = 1) {
    const k = makeKey([
      row.day,
      row.country,
      row.app_version,
      row.event_type,
      row.ref_type,
      row.ref_id || ''
    ]);
    const v = Number(this.daily.get(k) || 0) + Number(by || 0);
    this.daily.set(k, v);
  }
}

class NoopAggStore {
  async incrHourly() {}
  async incrDaily() {}
}

function getAggStore() {
  // Select by env var:
  // - ONETV_AGG_STORE=postgres
  // - ONETV_AGG_STORE=memory
  // - ONETV_AGG_STORE=noop
  const mode = String(process.env.ONETV_AGG_STORE || '').trim().toLowerCase();
  const dbUrl = String(
    process.env.ONETV_DATABASE_URL ||
    process.env.SUPABASE_DATABASE_URL ||
    process.env.DATABASE_URL ||
    ''
  ).trim();

  if ((mode === 'postgres' || (!mode && dbUrl)) && dbUrl) {
    const { PgAggStore } = require('./pgAggStore');
    if (!globalThis.__onetvPgAggStore) globalThis.__onetvPgAggStore = new PgAggStore(dbUrl);
    return globalThis.__onetvPgAggStore;
  }
  if (mode === 'memory') {
    if (!globalThis.__onetvAggStore) globalThis.__onetvAggStore = new InMemoryAggStore();
    return globalThis.__onetvAggStore;
  }
  return new NoopAggStore();
}

exports.getAggStore = getAggStore;

