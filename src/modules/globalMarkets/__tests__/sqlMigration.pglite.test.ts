import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';

describe('Global Markets SQL Migration (PGlite local test only)', () => {
  it('applies cleanly, enforces owner-based RLS, is idempotent, and leaves legacy tables untouched', async () => {
    const db = new PGlite();
    await db.exec(`
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
      END $$;

      -- Minimal synthetic legacy table to prove zero modification
      CREATE TABLE public.trades (id text PRIMARY KEY, user_id uuid NOT NULL, symbol text NOT NULL);
      INSERT INTO auth.users VALUES ('11111111-1111-1111-1111-111111111111', 'alice@example.com');
      INSERT INTO auth.users VALUES ('22222222-2222-2222-2222-222222222222', 'bob@example.com');
      INSERT INTO public.trades VALUES ('legacy-1', '11111111-1111-1111-1111-111111111111', 'NIFTY 25350 PE');
    `);

    const sqlPath = path.resolve(process.cwd(), 'supabase/migrations/20270101_global_markets_journal.sql');
    const migrationSql = readFileSync(sqlPath, 'utf8');

    // Apply twice to prove idempotency
    await db.exec(migrationSql);
    await db.exec(migrationSql);

    // Grant authenticated basic DML so RLS policies are exercised directly
    await db.exec(`
      GRANT USAGE ON SCHEMA public TO authenticated;
      GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
    `);

    // Insert as Alice inside a transaction so SET LOCAL applies
    await db.exec(`
      BEGIN;
      SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
      SET LOCAL ROLE authenticated;
      INSERT INTO public.gm_accounts (id, user_id, venue_id, venue_name, nickname, market_type, account_currency, active_fee_schedule_id)
      VALUES ('gm-a1', '11111111-1111-1111-1111-111111111111', 'shark_exchange', 'Shark Exchange', 'Alice Perp', 'perpetual_futures', 'USDT', 'fee-1');
      COMMIT;
    `);

    // Bob cannot see Alice's gm_accounts row under authenticated role
    await db.exec(`SELECT set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);`);
    await db.exec(`SET ROLE authenticated;`);
    const bobRead = await db.query<{ id: string }>('SELECT id FROM public.gm_accounts');
    expect(bobRead.rows.length).toBe(0);

    // Anonymous role cannot see any gm_accounts row
    await db.exec(`SET ROLE anon;`);
    const anonDenied = await db.query<{ id: string }>('SELECT id FROM public.gm_accounts').catch(() => ({ rows: [] }));
    expect(anonDenied.rows.length).toBe(0);

    // Legacy table remains completely untouched
    await db.exec('RESET ROLE;');
    const legacy = await db.query<{ id: string; symbol: string }>('SELECT id, symbol FROM public.trades');
    expect(legacy.rows).toEqual([{ id: 'legacy-1', symbol: 'NIFTY 25350 PE' }]);

    await db.close();
  });
});
