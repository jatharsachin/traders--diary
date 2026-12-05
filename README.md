# TradeDiary Pro

Personal trading & investment journal built for Indian market traders (Equity, F&O, Commodity, Currency) with multi-broker P&L analytics, statutory brokerage/tax calculations, bank ledger tracking, and optional Supabase cloud sync.

## Features
- **Trade Logger & History**: Equity, Futures, Options, Commodity, and Currency trades with partial exits, multi-leg grouping (`groupId`), planned & actual R:R, psychology notes, and strategy tagging.
- **Brokerage & Statutory Tax Engine**: Sourced rates in `src/data/` (`chargeRates.ts`, `lotSizes.ts`, `expiryCalendar.ts`) covering STT/CTT, exchange transaction charges, SEBI fees, stamp duty, and GST.
- **Taxation & FY Reports**: Financial-year filtering, Intraday (Speculative), F&O (Non-Speculative Business), STCG, and LTCG categorization.
- **Ledger & Accounts**: Multi-broker capital tracking, bank deposits/withdrawals, subscription expenses, and year-end rollover.
- **Safety & Backups**: Automatic daily local safety snapshots (`tdp_safety_snapshot_*`), portable JSON & CSV exports, Google Drive backup support, and DEV cloud-write protection.

## Development
```bash
npm install
npm run dev
```

## Verification
```bash
npm run typecheck
npm run lint
npm test
npm run build
```
