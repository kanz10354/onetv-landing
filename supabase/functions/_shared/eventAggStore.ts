import { getFirstEnv } from './env.ts';
import { PgAggStore } from './pgAggStore.ts';

function makeKey(parts: unknown[]) {
  return parts.map((p) => (p === null || p === undefined ? '' : String(p))).join('|');
}

class InMemoryAggStore {
  hourly = new Map<string, number>();
  daily = new Map<string, number>();

  async incrHourly(row: Record<string, unknown>, by = 1) {
    const k = makeKey([row.bucket_start, row.country, row.app_version, row.event_type, row.ref_type, row.ref_id || '']);
    const v = Number(this.hourly.get(k) || 0) + Number(by || 0);
    this.hourly.set(k, v);
  }

  async incrDaily(row: Record<string, unknown>, by = 1) {
    const k = makeKey([row.day, row.country, row.app_version, row.event_type, row.ref_type, row.ref_id || '']);
    const v = Number(this.daily.get(k) || 0) + Number(by || 0);
    this.daily.set(k, v);
  }
}

class NoopAggStore {
  async incrHourly() {}
  async incrDaily() {}
}

export function getAggStore() {
  const mode = String(Deno.env.get('ONETV_AGG_STORE') || '').trim().toLowerCase();
  const dbUrl = getFirstEnv(['ONETV_DATABASE_URL', 'SUPABASE_DATABASE_URL', 'SUPABASE_DB_URL', 'DATABASE_URL']);

  if ((mode === 'postgres' || (!mode && dbUrl)) && dbUrl) {
    const g = globalThis as unknown as { __onetvPgAggStore?: unknown };
    if (!g.__onetvPgAggStore) g.__onetvPgAggStore = new PgAggStore(dbUrl);
    return g.__onetvPgAggStore as PgAggStore;
  }
  if (mode === 'memory') {
    const g = globalThis as unknown as { __onetvAggStore?: InMemoryAggStore };
    if (!g.__onetvAggStore) g.__onetvAggStore = new InMemoryAggStore();
    return g.__onetvAggStore;
  }
  return new NoopAggStore();
}

type PgAggStore = {
  incrHourly: (row: Record<string, unknown>, by?: number) => Promise<void>;
  incrDaily: (row: Record<string, unknown>, by?: number) => Promise<void>;
};
