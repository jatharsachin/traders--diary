import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it, onTestFinished } from 'vitest';

const MIGRATIONS_DIR = path.resolve(__dirname, '../../../supabase/migrations');

function readMigration(name: string): string {
  return fs.readFileSync(path.join(MIGRATIONS_DIR, name), 'utf8');
}

async function bootstrapDisposablePostgres(): Promise<PGlite> {
  const db = new PGlite();
  onTestFinished(() => db.close());
  await db.exec(`
    create schema if not exists auth;
    create role anon;
    create role authenticated;
    create role service_role;

    create table auth.users (
      id uuid primary key,
      email text,
      raw_app_meta_data jsonb default '{}'::jsonb,
      raw_user_meta_data jsonb default '{}'::jsonb,
      created_at timestamptz not null default now()
    );
    create table auth.sessions (
      id uuid primary key,
      user_id uuid not null references auth.users(id),
      created_at timestamptz not null default now()
    );
    create table auth.mfa_factors (
      id uuid primary key,
      user_id uuid not null references auth.users(id),
      status text not null
    );

    create table public._test_ctx (uid uuid, jwt jsonb);
    insert into public._test_ctx values (null, '{}'::jsonb);

    create or replace function auth.uid() returns uuid language sql stable as $$
      select uid from public._test_ctx limit 1;
    $$;
    create or replace function auth.jwt() returns jsonb language sql stable as $$
      select jwt from public._test_ctx limit 1;
    $$;

    create table public.trades (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null,
      date text not null,
      symbol text not null,
      net_pnl numeric not null default 0
    );
    create table public.traders_diary_meta (
      user_id uuid not null,
      key text not null,
      value text not null,
      primary key (user_id, key)
    );
  `);
  return db;
}

describe('Local PostgreSQL SQL Migration & Read-Only Trigger Suite (PGlite)', () => {
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const activeTrialId = '22222222-2222-4222-8222-222222222222';
  const expiredTrialId = '33333333-3333-4333-8333-333333333333';
  const grandfatheredId = '44444444-4444-4444-8444-444444444444';
  const paidActiveId = '55555555-5555-4555-8555-555555555555';

  it('applies 20261212 -> 20261213 -> 20261214 -> 20261215 cleanly, preserves synthetic data, and supports idempotent re-runs', async () => {
    const db = await bootstrapDisposablePostgres();

    await db.exec(`
      insert into auth.users(id, email, raw_app_meta_data, raw_user_meta_data) values
        ('${ownerId}', 'owner@example.invalid', '{"role":"owner"}'::jsonb, '{"full_name":"Synthetic Owner"}'::jsonb),
        ('${activeTrialId}', 'trial@example.invalid', '{}'::jsonb, '{"full_name":"Active Trial"}'::jsonb),
        ('${expiredTrialId}', 'expired@example.invalid', '{}'::jsonb, '{"full_name":"Expired Trial"}'::jsonb),
        ('${grandfatheredId}', 'legacy@example.invalid', '{}'::jsonb, '{"full_name":"Legacy User"}'::jsonb),
        ('${paidActiveId}', 'paid@example.invalid', '{}'::jsonb, '{"full_name":"Paid Pro"}'::jsonb);

      insert into public.trades(user_id, date, symbol, net_pnl) values
        ('${ownerId}', '2026-12-01', 'NIFTY', 4500),
        ('${expiredTrialId}', '2026-12-02', 'RELIANCE', -1200),
        ('${grandfatheredId}', '2026-12-03', 'INFY', 2300);

      insert into public.traders_diary_meta(user_id, key, value) values
        ('${expiredTrialId}', 'daily_notes', '{"2026-12-02":{"notes":"Historical note"}}');
    `);

    await db.exec(readMigration('20261212_saas_commercial.sql'));
    await db.exec(readMigration('20261213_commercial_controls.sql'));

    // Set synthetic subscription states before 20261214 + 20261215
    await db.exec(`
      update public.subscriptions set status = 'trialing', trial_ends_at = now() + interval '15 days' where user_id = '${activeTrialId}';
      update public.subscriptions set status = 'trialing', trial_ends_at = now() - interval '2 days' where user_id = '${expiredTrialId}';
      update public.subscriptions set plan = 'pro', status = 'active', billing_cycle = 'yearly', current_period_end = now() + interval '180 days' where user_id = '${paidActiveId}';
    `);

    const preCounts = await db.query<{ c: number; s: string }>(`select count(*)::int as c, coalesce(sum(net_pnl), 0)::text as s from public.trades`);
    const preSubs = await db.query<{ c: number }>(`select count(*)::int as c from public.subscriptions`);

    // Apply 20261214 and 20261215
    await db.exec(readMigration('20261214_final_subscription_rules.sql'));
    await db.exec(readMigration('20261215_readonly_hardening.sql'));

    // Idempotent re-run of both 20261214 and 20261215 must succeed without error
    await db.exec(readMigration('20261214_final_subscription_rules.sql'));
    await db.exec(readMigration('20261215_readonly_hardening.sql'));

    const postCounts = await db.query<{ c: number; s: string }>(`select count(*)::int as c, coalesce(sum(net_pnl), 0)::text as s from public.trades`);
    const postSubs = await db.query<{ c: number }>(`select count(*)::int as c from public.subscriptions`);

    expect(postCounts.rows[0]).toEqual(preCounts.rows[0]);
    expect(postSubs.rows[0]).toEqual(preSubs.rows[0]);

    // Verify pricing defaults & payment_gateway_enabled = false & enforcement_enabled = false
    const pricing = await db.query<{ td_pricing: Record<string, unknown> }>(`select public.td_pricing('')`);
    expect(pricing.rows[0].td_pricing.proQuarterlyInr).toBe(499);
    expect(pricing.rows[0].td_pricing.proYearlyInr).toBe(1599);
    expect(pricing.rows[0].td_pricing.paymentGatewayEnabled).toBe(false);
    expect(pricing.rows[0].td_pricing.enforcementEnabled).toBe(false);

    // Verify UTC-deterministic calendar-month calculations even in IST timezone
    await db.exec(`set time zone 'Asia/Kolkata';`);
    const cal = await db.query<{ jan_qtr: string; mar_qtr: string; leap_yr: string }>(`
      select
        to_char(public.td_add_calendar_months('2026-01-31T00:00:00Z'::timestamptz, 3) at time zone 'UTC', 'YYYY-MM-DD') as jan_qtr,
        to_char(public.td_add_calendar_months('2026-03-31T00:00:00Z'::timestamptz, 3) at time zone 'UTC', 'YYYY-MM-DD') as mar_qtr,
        to_char(public.td_add_calendar_months('2028-02-29T00:00:00Z'::timestamptz, 12) at time zone 'UTC', 'YYYY-MM-DD') as leap_yr
    `);
    expect(cal.rows[0]).toEqual({
      jan_qtr: '2026-04-30',
      mar_qtr: '2026-06-30',
      leap_yr: '2029-02-28',
    });

    // Mark legacy user grandfathered explicitly in test fixture and enable enforcement
    await db.exec(`
      update public.subscriptions set grandfathered_access = true where user_id = '${grandfatheredId}';
      update public.platform_pricing set enforcement_enabled = true where id = 'default';
    `);

    // 1. Expired user blocked on INSERT, UPDATE, DELETE on trades and meta
    await db.exec(`update public._test_ctx set uid = '${expiredTrialId}';`);
    await expect(
      db.exec(`insert into public.trades(user_id, date, symbol, net_pnl) values ('${expiredTrialId}', '2026-12-13', 'TCS', 500);`)
    ).rejects.toThrow(/Read-Only Mode/);
    await expect(
      db.exec(`update public.trades set net_pnl = 999 where user_id = '${expiredTrialId}';`)
    ).rejects.toThrow(/Read-Only Mode/);
    await expect(
      db.exec(`delete from public.trades where user_id = '${expiredTrialId}';`)
    ).rejects.toThrow(/Read-Only Mode/);
    await expect(
      db.exec(`update public.traders_diary_meta set value = '{}' where user_id = '${expiredTrialId}' and key = 'daily_notes';`)
    ).rejects.toThrow(/Read-Only Mode/);

    for (const key of ['setups','notradedays','trades_overwrite_sync','future_diary_key']) {
      await expect(db.query("insert into public.traders_diary_meta(user_id,key,value) values (auth.uid(),$1,'{}')", [key])).rejects.toThrow(/Read-Only Mode/);
    }
    await expect(db.exec("update public.traders_diary_meta set key='user_name' where user_id=auth.uid() and key='daily_notes'")).rejects.toThrow(/Read-Only Mode/);
    await expect(db.exec("delete from public.traders_diary_meta where user_id=auth.uid()")).rejects.toThrow(/Read-Only Mode/);
    await db.exec("insert into public.traders_diary_meta(user_id,key,value) values (auth.uid(),'user_avatar','{}')");
    await db.exec("update public.subscriptions set plan='pro', status='active', current_period_end=null where user_id=auth.uid()");
    await expect(db.exec("delete from public.trades where user_id=auth.uid()")).rejects.toThrow(/Read-Only Mode/);

    // 2. Owner, Active Trial, Paid Pro, and Grandfathered users retain write access
    for (const allowedUid of [ownerId, activeTrialId, paidActiveId, grandfatheredId]) {
      await db.exec(`update public._test_ctx set uid = '${allowedUid}';`);
      await expect(
        db.exec(`insert into public.trades(user_id, date, symbol, net_pnl) values ('${allowedUid}', '2026-12-13', 'SBIN', 100);`)
      ).resolves.toBeDefined();
    }

    // 3. Payment order reservation blocked while payment_gateway_enabled = false
    await expect(
      db.exec(`select public.td_reserve_order('order_test_1', '${expiredTrialId}'::uuid, 'quarterly', 49900, '');`)
    ).rejects.toThrow(/Payment gateway is currently disabled/);

    // 4. Transaction rollback test
    await db.exec(`update public._test_ctx set uid = null;`);
    await expect(
      db.exec(`begin; update public.platform_pricing set pro_quarterly_inr = 999 where id = 'default'; do $$ begin raise exception 'Simulated failure'; end $$; commit;`)
    ).rejects.toThrow(/Simulated failure/);
    await db.exec('rollback;');
    const afterRollback = await db.query<{ pro_quarterly_inr: number }>(`select pro_quarterly_inr from public.platform_pricing where id = 'default'`);
    expect(afterRollback.rows[0].pro_quarterly_inr).toBe(499);
  });

  it('handles partial installation without existing diary triggers (Scenario C)', async () => {
    const db = await bootstrapDisposablePostgres();
    await db.exec(`
      insert into auth.users(id, email) values ('${expiredTrialId}', 'partial@example.invalid');
    `);
    await db.exec(readMigration('20261212_saas_commercial.sql'));
    await db.exec(readMigration('20261213_commercial_controls.sql'));
    // Simulate production excluding diary triggers earlier
    await db.exec(`
      drop trigger if exists td_trade_limits on public.trades;
      drop trigger if exists td_account_limits on public.traders_diary_meta;
      update public.subscriptions set status = 'trialing', trial_ends_at = now() - interval '1 day' where user_id = '${expiredTrialId}';
    `);

    await db.exec(readMigration('20261214_final_subscription_rules.sql'));
    await db.exec(readMigration('20261215_readonly_hardening.sql'));

    await db.exec(`
      update public.platform_pricing set enforcement_enabled = true where id = 'default';
      update public._test_ctx set uid = '${expiredTrialId}';
    `);

    await expect(
      db.exec(`insert into public.trades(user_id, date, symbol, net_pnl) values ('${expiredTrialId}', '2026-12-13', 'HDFCBANK', 200);`)
    ).rejects.toThrow(/Read-Only Mode/);
  });
});

it('restores only the signed-in diary and rolls back failed replacements', async () => {
  const db = await bootstrapDisposablePostgres();
  const owner = '10000000-0000-0000-0000-000000000001';
  const other = '10000000-0000-0000-0000-000000000002';
  await db.exec(`
    update public._test_ctx set uid = '${owner}';
    alter table public.trades
      add entrytime text, add exittime text, add segment text, add product text, add action text,
      add qty numeric, add entryprice numeric, add exitprice numeric, add slippagepoints numeric,
      add stoploss numeric, add target numeric, add strategy text, add rulesfollowed jsonb,
      add emotion text, add mistake text, add notes text, add isexpiryday boolean,
      add durationminutes integer, add grosspnl numeric, add brokerage numeric, add taxes numeric,
      add netpnl numeric, add roi numeric, add actualrr numeric, add tags jsonb;
    insert into public.trades(user_id,date,symbol) values ('${owner}','2026-01-01','old'), ('${other}','2026-01-01','other');
  `);
  await db.exec(readMigration('20261220_atomic_restore.sql'));
  const row = { user_id: owner, id: owner, date: '2026-01-02', symbol: 'new' };
  const restore = (rows: unknown[]) => db.query('select public.restore_diary_trades($1,$2,$3)',
    [owner, JSON.stringify(rows), JSON.stringify({ broker_accounts: [] })]);
  await expect(restore([{ ...row, user_id: other }])).rejects.toThrow(/Wrong account/);
  await expect(restore([row, row])).rejects.toThrow(/duplicate key/);
  const symbols = async () => (await db.query('select symbol from public.trades order by symbol')).rows;
  expect(await symbols()).toEqual([{symbol:'old'}, {symbol:'other'}]);
  await restore([row]);
  expect(await symbols()).toEqual([{symbol:'new'}, {symbol:'other'}]);
  expect((await db.query('select key from public.traders_diary_meta')).rows).toEqual([{key:'broker_accounts'}]);
}, 30000);
