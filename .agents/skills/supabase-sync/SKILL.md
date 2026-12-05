---
name: supabase-sync
description: "Supabase schema, RLS policies, and cloud sync rules for TradeDiary Pro. Use when editing supabaseClient.ts, migrations, or DB setup scripts. Do NOT use for local-only UI components or tax math."
---

Read data-protection first. Its rules override this skill.

# Supabase Sync & Security Rules

- **RLS Policies**: Every policy on user tables (`trades`, `traders_diary_meta`, `contact_submissions`) must use `auth.uid() = user_id` only (never `USING (true)`).
- **Query Filtering**: Every client query/mutation must also explicitly filter `.eq('user_id', user.id)`.
- **No Secrets in Client**: Never include `service_role` keys in client code or `.env`.
- **Column Mapping**: Lowercase PostgreSQL column names (`netpnl`, `entryprice`) and camelCase TypeScript fields (`netPnL`, `entryPrice`) are converted ONLY inside `prepareTradeForCloud` and `parseTradeFromCloud`.
- **Notes Metadata**: Never write new data after `---METADATA---` in `notes` except through `prepareTradeForCloud` preserving existing keys.
- **Allowed SQL**: Only `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`, `DROP POLICY`, `CREATE POLICY`, and `ADD COLUMN` (nullable or with a default) may ever be executed, and only after confirming `0` rows have `user_id IS NULL`.
