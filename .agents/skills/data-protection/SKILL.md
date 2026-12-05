---
name: data-protection
description: "Absolute rules protecting my entered data. Applies to every task. Read first, always."
---

# Data Protection (Absolute Rules)

"User data" means everything entered by the user or saved by the app for the user: trade logs, partial exits, bank and ledger entries, subscription entries, broker accounts, strategies, capital, notes, settings, and all stored calculated values. It lives in browser `localStorage`, in Supabase tables, and in backup files.

You may change any **code** however you like. You may **NEVER** add, edit, modify, overwrite, reset, migrate, or delete **user data**. Not a single record, not a single field, not even to "fix" or "improve" it.

1. **A1**: Never write or run anything that deletes, clears, resets, truncates, overwrites, or bulk-edits user data: no `localStorage.clear()`, no `removeItem` on data keys, no `resetToMockData` outside DEV, no seed or demo data written into real storage, no "migrate all records", no "recalculate all trades and save", no auto-repair of old records on load. Do not build any such feature.
2. **A2**: Never rename a `localStorage` key and never change the shape of stored objects so that an old record fails to load. New fields are always optional with safe fallbacks. Reading an old record must never trigger a write.
3. **A3**: Supabase rows are untouchable. The ONLY statements you may ever execute are: `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`, `DROP POLICY`, `CREATE POLICY`, and `ADD COLUMN` (nullable or with a default). Never `DROP TABLE`, `DROP COLUMN`, `DELETE`, `TRUNCATE`, `UPDATE`, `INSERT`, `ALTER COLUMN TYPE`, or `db reset`. Before any policy change, confirm with a read-only count that zero rows in that table have `user_id IS NULL`; if not zero, do not apply it and record this.
4. **A4**: In `prepareTradeForCloud` and `parseTradeFromCloud`, only ADD new optional fields with fallbacks. Never change existing keys or conversions.
5. **A5**: Stored calculated values (`netPnL`, `brokerage`, `taxes`, `charges`, `R:R`) of existing records stay exactly as they are. Corrected formulas apply only to trades created or edited by the user in the future.
6. **A6**: Default or demo data (`DEFAULT_BROKER_ACCOUNTS`, mock trades) may only appear for a brand-new empty user. Changing defaults must never remove, rename, or alter accounts or records that already exist in storage.
7. **A7**: Development must be write-proof: when `import.meta.env.DEV` is true, every `insert`, `update`, `upsert`, and `delete` to Supabase is skipped and logged unless `VITE_ALLOW_CLOUD_WRITE === 'true'`. Never set that variable anywhere. Never log in with the user's real account for testing; use local-only mode with data generated in DEV.
8. **A8**: **COUNT CHECK, every single task**: before starting, record the number of trades, ledger/bank entries, subscription entries, and broker accounts in local test storage; after finishing, record them again. If any count changed, or any stored record's saved values changed, `git revert` that commit immediately, write it under `COULD NOT DO`, and continue with the next task.
9. **A9**: If a task seems to need touching user data in any way, do NOT do it. Record it under `COULD NOT DO` and continue.
