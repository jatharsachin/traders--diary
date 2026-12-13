# Live Supabase Migration Report

- **Project:** `TradersDiary` (`jnjmrkvslkipfqnvtero`, `ap-southeast-2`, Postgres `17.6.1.127`)
- **Status:** **COMPLETED SUCCESSFULLY**

## 1. Migrations Applied
1. `20261214_final_subscription_rules` (`20261213034329`)
2. `20261215_readonly_hardening` (`20261213034344`)

## 2. Objects Added or Corrected
- `public.platform_pricing`: Added commercial configuration & feature flag columns (`quarterly_months`, `yearly_months`, `yearly_free_months`, `auto_calculate_yearly`, `yearly_manual_override_inr`, `trial_enabled`, `reminder_days`, `expiry_restrictions`, `payment_gateway_enabled`, `enforcement_enabled`, `plan_switch_policy`). Updated `'default'` row from `399 / 1499` to `499 / 1599` (`yearly_manual_override_inr = 1599`), keeping `payment_gateway_enabled = false` and `enforcement_enabled = false`.
- `public.subscriptions`: Added `grandfathered_access`, `trial_consumed`, `complimentary_access` (without altering any existing rows).
- Functions: Added `td_add_calendar_months`, `td_access_base` + updated `td_access` (`OWNER_LIFETIME` / `COMPLIMENTARY_ACCESS`), `td_plan_guard`, and updated `td_pricing`, `td_admin_change`, `handle_new_user_saas`, `td_reserve_order`, `td_capture`, `is_user_pro` (`search_path = ''`).
- Triggers: Installed `td_trade_limits` on `public.trades` and `td_account_limits` on `public.traders_diary_meta` (`BEFORE INSERT OR DELETE OR UPDATE`).

## 3. Before / After Integrity Verification (Read-Only)
| Check | Before Migration | After Migration |
|---|---:|---:|
| `auth.users` (`owner/admin`) | `3` (`1`) | `3` (`1`) |
| `public.trades` (`trades_id_checksum`) | `396` (`05e22c9127e2f258c194e0bac6dd7131`) | `396` (`05e22c9127e2f258c194e0bac6dd7131`) |
| `public.traders_diary_meta` (`meta_checksum`) | `19` (`b9b856e9d33b4151cb689744e18b40cd`) | `19` (`b9b856e9d33b4151cb689744e18b40cd`) |
| `public.profiles` | `3` | `3` |
| `public.subscriptions` (`trialing` / `active` / `expired`) | `3` (`1 / 2 / 0`) | `3` (`1 / 2 / 0`) |

## 4. Feature Flags & Access Status
- **Owner Access:** `owner/admin` role preserved (`1` account), `OWNER_LIFETIME` supported, MFA (`aal2`) preserved.
- **Subscription Pricing (`td_pricing('')`):** Quarterly `₹499` (3 mo), Yearly `₹1,599` (12 mo manual override), Trial `30 days`.
- **Read-Only Infrastructure:** Installed and inactive (`enforcement_enabled = false`).
- **Payment Gateway:** Disabled (`payment_gateway_enabled = false`).
- **Remaining Pre-Launch Steps:** Owner confirmation of `src/config/businessInfo.ts` placeholders, Edge Function deployment (`create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook`, `verify-entitlement`, `refund-payment`) when ready, and Razorpay KYC/keys in a separate phase.
