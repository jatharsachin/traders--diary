# Live Supabase Read-Only Audit

- **Project:** `TradersDiary` (`jnjmrkvslkipfqnvtero`, `ap-southeast-2`, Postgres `17.6.1.127`, `ACTIVE_HEALTHY`)
- **Audit Mode:** Strictly Read-Only (`SELECT` / `list_tables` / `list_migrations`)

## 1. Baseline Counts & Privacy-Safe Checksums
- `auth.users`: `3` (`owner/admin` role count: `1`)
- `public.trades`: `396` (`NULL user_id`: `0`, `trades_id_checksum`: `05e22c9127e2f258c194e0bac6dd7131`)
- `public.traders_diary_meta`: `19` (`NULL user_id`: `0`, `meta_checksum`: `b9b856e9d33b4151cb689744e18b40cd`)
  - Nested item counts: `bank_accounts: 2`, `bank_transactions: 17`, `broker_accounts: 3`, `capital_adjustments: 22`, `contract_notes: 27`, `daily_notes: 13`, `investments: 9`, `notradedays: 7`, `setups: 11`, `subscription_expenses: 11`, `weekly_retrospectives: 1`
- `public.profiles`: `3`
- `public.subscriptions`: `3` (`trialing: 1`, `active: 2`, `expired: 0`)
- `public.platform_pricing`: `1` (`id = 'default'`, `pro_quarterly_inr = 399`, `pro_yearly_inr = 1499`, `trial_days = 30`)
- `public.coupons`: `1`, `public.user_sessions`: `2`, `public.admin_audit_logs`: `2`
- `public.payments`, `payment_orders`, `webhook_events`, `announcements`, `inquiries`: `0`

## 2. Schema & Migration Drift Findings
- Applied migration recorded in `supabase_migrations`: `20261205105020_enforce_strict_rls_policies`.
- `20261212` and `20261213` tables, RLS policies, and functions (`td_access`, `td_admin_change`, `td_admin_snapshot`, `td_capture`, `td_pricing`, `td_refund`, `td_require_admin`, `td_reserve_order`, `td_role`, `td_session_ok`, `td_submit_inquiry`, `is_user_pro`, `handle_new_user_saas`) are present, **except** diary triggers (`td_trade_limits`, `td_account_limits`) and restrictive session policies were intentionally omitted.
- **Missing objects (pending `20261214` + `20261215`)**:
  - `platform_pricing` commercial columns (`quarterly_months`, `yearly_months`, `yearly_free_months`, `auto_calculate_yearly`, `yearly_manual_override_inr`, `trial_enabled`, `reminder_days`, `expiry_restrictions`, `payment_gateway_enabled`, `enforcement_enabled`, `plan_switch_policy`).
  - `subscriptions` columns (`grandfathered_access`, `trial_consumed`, `complimentary_access`).
  - `td_add_calendar_months`, `td_access_base`, `td_plan_guard`, and `td_trade_limits` / `td_account_limits` triggers.
  - `is_user_pro` currently has `proconfig = null` (missing `SET search_path = ''`).
  - `platform_pricing` still holds legacy `399 / 1499` defaults.
