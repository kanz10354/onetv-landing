import { Pool } from 'https://deno.land/x/postgres@v0.17.0/mod.ts';

function toInt(n: unknown, fallback = 0) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.trunc(v);
}

export class PgAggStore {
  private pool: Pool;
  private _schemaEnsured = false;
  private _schemaEnsuring: Promise<void> | null = null;

  constructor(connectionString: string) {
    this.pool = new Pool(String(connectionString || '').trim(), toInt(Deno.env.get('ONETV_PG_POOL_MAX') || 2, 2), true);
  }

  private async _ensureSchema() {
    if (this._schemaEnsured) return;
    if (this._schemaEnsuring) return await this._schemaEnsuring;

    this._schemaEnsuring = (async () => {
      const client = await this.pool.connect();
      try {
        await client.queryObject(`
          CREATE TABLE IF NOT EXISTS event_agg_hourly (
            bucket_start timestamptz NOT NULL,
            country char(2) NOT NULL,
            app_version text NOT NULL,
            event_type text NOT NULL,
            ref_type text NOT NULL,
            ref_id text NOT NULL DEFAULT '',
            count bigint NOT NULL DEFAULT 0,
            CONSTRAINT event_agg_hourly_event_type_chk CHECK (event_type IN ('app_open','ad_shown','ad_clicked','update_shown','update_clicked')),
            CONSTRAINT event_agg_hourly_ref_type_chk CHECK (ref_type IN ('none','ad','update'))
          );
        `);
        await client.queryObject(`
          DO $$
          BEGIN
            IF NOT EXISTS (
              SELECT 1 FROM pg_constraint WHERE conname = 'event_agg_hourly_pkey'
            ) THEN
              ALTER TABLE event_agg_hourly
                ADD CONSTRAINT event_agg_hourly_pkey
                PRIMARY KEY (bucket_start, country, app_version, event_type, ref_type, ref_id);
            END IF;
          END $$;
        `);

        await client.queryObject(`
          CREATE TABLE IF NOT EXISTS event_agg_daily (
            day date NOT NULL,
            country char(2) NOT NULL,
            app_version text NOT NULL,
            event_type text NOT NULL,
            ref_type text NOT NULL,
            ref_id text NOT NULL DEFAULT '',
            count bigint NOT NULL DEFAULT 0,
            CONSTRAINT event_agg_daily_event_type_chk CHECK (event_type IN ('app_open','ad_shown','ad_clicked','update_shown','update_clicked')),
            CONSTRAINT event_agg_daily_ref_type_chk CHECK (ref_type IN ('none','ad','update'))
          );
        `);
        await client.queryObject(`
          DO $$
          BEGIN
            IF NOT EXISTS (
              SELECT 1 FROM pg_constraint WHERE conname = 'event_agg_daily_pkey'
            ) THEN
              ALTER TABLE event_agg_daily
                ADD CONSTRAINT event_agg_daily_pkey
                PRIMARY KEY (day, country, app_version, event_type, ref_type, ref_id);
            END IF;
          END $$;
        `);

        await client.queryObject(`CREATE INDEX IF NOT EXISTS idx_hourly_by_event_country_time ON event_agg_hourly (event_type, country, bucket_start DESC);`);
        await client.queryObject(`CREATE INDEX IF NOT EXISTS idx_hourly_by_ref ON event_agg_hourly (ref_type, ref_id, bucket_start DESC);`);
        await client.queryObject(`CREATE INDEX IF NOT EXISTS idx_hourly_by_version_time ON event_agg_hourly (app_version, bucket_start DESC);`);

        await client.queryObject(`CREATE INDEX IF NOT EXISTS idx_daily_by_event_country_day ON event_agg_daily (event_type, country, day DESC);`);
        await client.queryObject(`CREATE INDEX IF NOT EXISTS idx_daily_by_ref ON event_agg_daily (ref_type, ref_id, day DESC);`);
        await client.queryObject(`CREATE INDEX IF NOT EXISTS idx_daily_by_version_day ON event_agg_daily (app_version, day DESC);`);

        this._schemaEnsured = true;
        try {
          console.log('[ONETV][db] schema ensured');
        } catch (_) {}
      } finally {
        client.release();
      }
    })();

    try {
      await this._schemaEnsuring;
    } finally {
      this._schemaEnsuring = null;
    }
  }

  async incrHourly(row: Record<string, unknown>, by = 1) {
    const inc = toInt(by, 1);
    if (!inc) return;
    const q = `
      INSERT INTO event_agg_hourly
        (bucket_start, country, app_version, event_type, ref_type, ref_id, count)
      VALUES
        ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (bucket_start, country, app_version, event_type, ref_type, ref_id)
      DO UPDATE SET count = event_agg_hourly.count + EXCLUDED.count
    `;
    const vals = [
      row.bucket_start,
      row.country,
      row.app_version,
      row.event_type,
      row.ref_type,
      row.ref_id || '',
      inc
    ];
    try {
      await this.pool.queryObject(q, vals);
    } catch (e) {
      const code = String((e as { code?: string })?.code || '');
      if (code === '42P01') {
        await this._ensureSchema();
        await this.pool.queryObject(q, vals);
        return;
      }
      throw e;
    }
  }

  async incrDaily(row: Record<string, unknown>, by = 1) {
    const inc = toInt(by, 1);
    if (!inc) return;
    const q = `
      INSERT INTO event_agg_daily
        (day, country, app_version, event_type, ref_type, ref_id, count)
      VALUES
        ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (day, country, app_version, event_type, ref_type, ref_id)
      DO UPDATE SET count = event_agg_daily.count + EXCLUDED.count
    `;
    const vals = [
      row.day,
      row.country,
      row.app_version,
      row.event_type,
      row.ref_type,
      row.ref_id || '',
      inc
    ];
    try {
      await this.pool.queryObject(q, vals);
    } catch (e) {
      const code = String((e as { code?: string })?.code || '');
      if (code === '42P01') {
        await this._ensureSchema();
        await this.pool.queryObject(q, vals);
        return;
      }
      throw e;
    }
  }
}
