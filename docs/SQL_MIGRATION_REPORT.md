# SQL Migration Report (Local Verification)

## 1. Migrations Reviewed & Hardened
- `supabase/migrations/20261205_fix_rls.sql`
- `supabase/migrations/20261212_saas_commercial.sql`
- `supabase/migrations/20261213_commercial_controls.sql`
- `supabase/migrations/20261214_final_subscription_rules.sql` (hardened for idempotency & UTC calendar-month determinism)
- `supabase/migrations/20261215_readonly_hardening.sql` (**new incremental migration**)

## 2. Issues Identified & Fixed
1. **Non-Idempotent Function Rename (`20261214`)**: `alter function public.td_access(text,text) rename to td_access_base` failed if re-run or if `td_access_base` already existed. Wrapped in an idempotent `DO $$` check + `create or replace function public.td_access(...)`.
2. **PL/pgSQL Trigger Field Error (`record "new" has no field "key"`)**: Sharing `td_plan_guard()` across `trades` and `traders_diary_meta` caused PostgreSQL to fail when accessing `new.key` on `trades`. Fixed in `20261215` using `coalesce(to_jsonb(new)->>'key', to_jsonb(old)->>'key')` and `coalesce(new.user_id, old.user_id)`.
3. **Incomplete Read-Only Coverage (`DELETE` & Financial/Journal Meta Keys)**: Previous triggers only covered `INSERT OR UPDATE` and only `broker_accounts` on `traders_diary_meta`. `20261215` installs `BEFORE INSERT OR UPDATE OR DELETE` triggers covering `trades` and all 13 financial/journal keys in `traders_diary_meta`, while keeping `enforcement_enabled = false` and `payment_gateway_enabled = false` by default.
4. **Timezone-Sensitive Calendar Months**: Updated `td_add_calendar_months` to perform `make_interval(months => ...)` in UTC so month-end clamping (`Jan 31 + 3 mo = Apr 30`, `Mar 31 + 3 mo = Jun 30`, `Feb 29 2028 + 12 mo = Feb 28 2029`) is identical under `Asia/Kolkata` and `UTC`.

## 3. Local PostgreSQL (PGlite) Test Results
Executed in `src/utils/__tests__/sqlMigration.pglite.test.ts`:
- **Scenario A/B/D (Full chain + Idempotent Re-runs)**: Passed. Pre/post synthetic `trades` counts (`3`), P&L sum (`5600`), and `subscriptions` counts (`5`) remained identical.
- **Scenario C (Partial Install without Diary Triggers)**: Passed. `20261215` safely installed missing triggers and blocked expired-user writes.
- **Transaction Rollback**: Passed. Simulated exception inside `BEGIN; ... COMMIT;` rolled back pricing change cleanly.
- **Write Authorization (`INSERT`/`UPDATE`/`DELETE`)**: Expired user blocked with `42501 Read-Only Mode`; Owner, Active Trial, Paid Pro, and Grandfathered users allowed.

## 4. Production Pre-Deployment & Rollback SQL (Do Not Run Here)
- **Pre-Check (Read-Only)**:
  ```sql
  select pro_quarterly_inr, pro_yearly_inr, payment_gateway_enabled, enforcement_enabled from public.platform_pricing where id = 'default';
  select count(*) filter (where user_id is null) as null_trade_owners from public.trades;
  ```
- **Rollback**:
  ```sql
  update public.platform_pricing set enforcement_enabled = false, payment_gateway_enabled = false where id = 'default';
  ```
