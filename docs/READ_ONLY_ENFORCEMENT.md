# Read-Only Mode Enforcement Coverage

## 1. Centralized Entitlements & Access States
- `src/utils/subscriptionEntitlements.ts`:
  - Access states: `OWNER_LIFETIME`, `TRIAL_ACTIVE`, `TRIAL_EXPIRED`, `SUBSCRIPTION_ACTIVE`, `SUBSCRIPTION_EXPIRED`, `COMPLIMENTARY_ACCESS`, `PAYMENT_PENDING`, `SUSPENDED`.
  - Exports: `getAccessState()`, `resolveAccountAccessState()`, `canPerformAction()`, `assertWriteAllowed()`, `isProEntitled()`, `isReadOnlyAccess()`.
- `src/hooks/useEntitlements.ts`:
  - Exports `useEntitlements()` hook for React components.

## 2. Multi-Layer Enforcement Matrix
| Layer | Coverage | Behavior When Enforced & Expired |
|---|---|---|
| **UI & Shortcuts** (`src/App.tsx`) | `handleNewTrade` (`N` key, Sidebar button, Top Nav, Command Palette), Read-Only tooltip | Displays calm notice `"Your trial or subscription has ended. Your existing records are safe and available to view and export."`, never clears drafts |
| **Store Actions** (`src/store/useTradeStore.ts`) | Diary write actions (`addTrade`, `editTrade`, `deleteTrade`, `bulkImportTrades`, `clearFYData`, `setBaseCapital`, `add/edit/delete` CapitalAdjustment, Investment, Setup, BrokerAccount, BankAccount, SubscriptionExpense, BankTransaction, Transfer, ContractNote, DailyNote, WeeklyRetrospective, NoTradeDay, BrokerCharges) | Rejects writes before persistence. Bulk imports throw on denial. |
| **Database Triggers** (`20261215_readonly_hardening.sql`) | `BEFORE INSERT OR UPDATE OR DELETE` on `public.trades` and `public.traders_diary_meta` | Raises `42501 Read-Only Mode` for expired non-grandfathered accounts when `enforcement_enabled = true` |
| **Allowed Always** | Viewing trades, Dashboard, Calendar, Day Book, Ledger, Taxation, Reports, CSV/JSON/PDF exports, Settings, MFA, Support, Logout | Never blocked; historical data never deleted |

Expired accounts can load cloud snapshots into memory without overwriting the local cache or uploading missing keys. Day Book saves, JSON restore, manual push, FY locks and investment refresh check access. SQL allows only user_name and user_avatar metadata changes during enforced expiry and checks both sides of key changes. A paid plan requires a future expiry unless separately privileged.

## 3. Feature Flag Defaults
- `enforcement_enabled = false` (existing installations remain unrestricted until explicitly enabled)
- `payment_gateway_enabled = false` (displays `"Payments are not available yet."`)
- Owner (`OWNER_LIFETIME`) and `grandfathered_access` / `complimentary_access` are always excluded from Read-Only restrictions.
