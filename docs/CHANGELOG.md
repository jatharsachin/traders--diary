# TradeDiary Pro — Changelog

## 2026-12-07 — Roadmap Fixes, UI Enhancements & Features (`roadmap/bugs-ui-features` -> `main`)

### मराठी सारांश (Marathi Summary)
- **चाचण्या व बग दुरुस्ती**: `accountScope` (5 चाचण्या) आणि `fyHelper` (3 चाचण्या) साठी युनिट चाचण्या जोडल्या; एकूण 11 फाइल्स / 75 चाचण्या यशस्वी.
- **UI सुधारणा व नवीन फीचर्स**: डॅशबोर्ड KPI क्लिक-टू-फिल्टर, पोर्टफोलिओ हीटमॅप, डुप्लिकेट ट्रेड चेतावणी, Quick Entry मोड, कॅलेंडर रेंज सिलेक्ट, DayBook नोट्स (`tdp_daybook_notes`), Trade Replay, Daily Summary, Break-Even कॅल्क्युलेटर, Trade Templates (`tdp_trade_templates`), ITR Helper (`ItrHelperCard.tsx`), आणि Broker PDF रिपोर्ट जोडले.
- **डेटा सुरक्षा**: जुन्या डेटाच्या संख्येत (`trades=2, ledger=2, subscriptions=1, accounts=2`) कोणताही बदल केलेला नाही.

### English Technical Changelog
- **Tests**: Added `src/utils/__tests__/accountScope.test.ts` and `src/utils/__tests__/fyHelper.test.ts` (75/75 passing).
- **UI & Features**: Added Dashboard KPI click-to-filter & Portfolio Concentration Heatmap (`Dashboard.tsx`), Broker PDF button (`BrokerPerformanceSection.tsx`), Duplicate warning, Quick Entry mode, Break-Even badge & Trade Templates (`TradeLogger.tsx`), Range Select summary (`TradingCalendar.tsx`), DayBook Notes, Trade Replay & Daily Summary (`DayBook.tsx`), ITR Helper (`src/components/taxation/ItrHelperCard.tsx`), and `Help.tsx` updates.

---

## 2026-12-07 — Combined Polish & Features Release (`master/combined-polish` -> `main`)

### मराठी सारांश (Marathi Summary)
- **डेटा सुरक्षा व डार्क टर्मिनल UI**: ॲप पूर्णपणे डार्क थीममध्ये पॉलिश केले आहे, एकसारखे `₹` फॉरमॅटिंग (`src/utils/indianCurrency.ts`) लागू केले आहे आणि `Settings > Data` मध्ये Read-Only `localStorage` वापर मोजमाप व `v2026.12` व्हर्जन फुटर जोडले आहे. जुन्या डेटाच्या संख्येत (`trades=2, ledger=2, subscriptions=1, accounts=2`) कोणताही बदल झालेला नाही.
- **ब्रोकर व टॅक्स सुधारणा**: NSE 2025-26 सुट्ट्या (`expiryCalendar.ts`), Fyers व Upstox ब्रोकरेज दर (`chargeRates.ts`), तसेच `Setup × Broker/Account Matrix` (`StrategyManager.tsx`) व व्यक्तीनिहाय टॅक्स (`Taxation.tsx`) जोडले आहेत.
- **लॉग्ज, डॅशबोर्ड व कॅलेंडर**: `TradeTable.tsx` मध्ये Hedged Spread Parent/Child ओळी, `Dashboard.tsx` मध्ये `Overview | Performance | Discipline | Review` टॅब्स, आणि मोबाईल कॅलेंडर (`TradingCalendar.tsx`) लिस्ट व्ह्यू सुधारले आहेत.
- **इन्व्हेस्टमेंट्स व प्रो फीचर्स**: `tdp_market_quotes_cache` द्वारे ६०-सेकंद लाइव्ह कोट कॅशे (`marketQuotesCache.ts`) जुन्या नोंदींना हात न लावता जोडला आहे; तसेच Advance Tax, Risk Guard (`tdp_risk_guard`), Monthly Goal (`tdp_monthly_goal`), Instrument Lifetime P&L, Monthly Charges Leakage, आणि अद्ययावत `Help.tsx` जोडले आहेत.

### English Technical Changelog
- **Source Data & Proxy**: Added NSE 2025-26 holidays (`src/data/expiryCalendar.ts`), Fyers & Upstox schedules + `needsReviewNote` for Groww/Angel One/Kotak Neo (`src/data/chargeRates.ts`), and rate-limit + `Cache-Control` in `api/yahoo-proxy.js`.
- **UI, Scope & Views**: Polished dark inputs/tabular-nums (`src/styles/ui.css`, `src/index.css`), unified `₹` (`src/utils/indianCurrency.ts`), added `Setup × Broker/Account Matrix` (`src/utils/setupMatrix.ts`, `StrategyManager.tsx`), parent/child hedged spread rows (`TradeTable.tsx`), Dashboard section tabs (`Dashboard.tsx`), and mobile calendar list defaults (`TradingCalendar.tsx`).
- **Investments & Pro Features**: Added `src/utils/marketQuotesCache.ts` (`tdp_market_quotes_cache`, 60s TTL, batch v7 + v8 fallback, `>40%` split/source warning) and `src/utils/proFeatures.ts` (Advance Tax, Risk Guard, Monthly Goal, Instrument Lifetime P&L, Monthly Charges Leakage).
- **Cleanup, Security & Docs**: Added `Store Split Map (Future)` (`CODEBASE_MEMORY.md`), read-only `localStorage` usage estimator (`ProfileSettingsModal.tsx`), footer version `v2026.12` (`App.tsx`), verified zero hardcoded secrets & `20261205_fix_rls.sql` RLS policies, and added `docs/COMBINED_RELEASE_REPORT.md`.

---

## 2026-12-05 — Master Plan Release (`fix/master-plan` -> `main`)

### मराठी सारांश (Marathi Summary)
- **डेटा सुरक्षा (Data Safety)**:
  - तुमचा जुना डेटा (ट्रेड्स, बँक नोंदी, सबस्क्रिप्शन्स, ब्रोकर खाती) पूर्णपणे सुरक्षित (Read-Only) ठेवला आहे; लोड करताना कोणताही जुना डेटा बदलला जात नाही.
  - दररोज आपोआप स्थानिक सेफ्टी स्नॅपशॉट (`tdp_safety_snapshot_YYYY-MM-DD`, कमाल ७ दिवस) तयार होतो आणि `Settings > Backup & Spreadsheet` तसेच `Settings > Data` मधून तो रिस्टोअर / एक्सपोर्ट करता येतो.
  - महत्त्वाचा डेटा डिलीट किंवा रिस्टोअर करण्यापूर्वी `"DELETE MY DATA"` टाइप करणे अनिवार्य केले आहे.
  - `Settings > Security` मध्ये Supabase Row-Level Security (RLS) साठी तयार SQL आणि Copy बटण दिले आहे.
- **कर आणि ब्रोकरेज सुधारणा (Tax & Brokerage Fixes)**:
  - `CEAT`, `PERSISTENT`, `PETRONET` सारखे शेअर्स चुकून Options किंवा F&O मानले जात होते (`BUG-01`, `BUG-11`) — ते आता अचूक ओळखले जातात.
  - अधिकृत NSE/BSE/Zerodha/Dhan दरांनुसार STT/CTT आणि Exchange Charges जोडले आहेत (`src/data/chargeRates.ts`).
  - Partial Exits चे आकडे अचूक प्रत्येक लेगच्या बेरजेने मोजले जातात (`BUG-02`, `BUG-03`), आणि `'vaccum grid'` साठी असलेला चुकीचा hardcoded ब्रोकरेज नियम काढून टाकला आहे (`BUG-04`).
  - Holding Period (STCG/LTCG) स्थानिक तारखेनुसार अचूक केले आहे (`BUG-05`), R:R मोजणी सुधारली आहे (`BUG-08`), आणि `groupId` द्वारे Multi-leg ट्रेड्स अचूक जोडले आहेत (`BUG-09`).
  - Expiry आणि Lot Size (`NIFTY`, `BANKNIFTY`, `SENSEX`, इ.) अधिकृत नियमांनुसार अपडेट केले आहेत (`BUG-07`, `BUG-10`).
- **ॲप सुधारणा (App Improvements)**:
  - Nifty Ticker साठी सार्वजनिक CORS प्रॉक्सी काढून सुरक्षित `/api/yahoo-proxy` (फक्त Yahoo Finance साठी) वापरला आहे (`BUG-12`).
  - प्रत्येक टॅबला स्वतंत्र URL दिली आहे (`react-router-dom`), जेणेकरून Browser Back बटण नीट काम करते.
  - `Settings > Data` (१-क्लिक JSON एक्सपोर्ट व स्नॅपशॉट माहिती) आणि `Settings > Reference data` (अधिकृत दर, लॉट साईझ आणि एक्सपायरीचे दुवे) हे नवीन टॅब जोडले आहेत.

---

### English Technical Changelog
- **Safety Layer & Read-Only Guarantees**:
  - Added daily automatic local safety snapshots (`src/utils/safetySnapshot.ts`) + `"DELETE MY DATA"` confirmation guards for destructive actions.
  - Added DEV cloud-write guard (`VITE_ALLOW_CLOUD_WRITE`) and empty/shrink cloud-delete protection in `src/utils/supabaseClient.ts`.
  - Made all `load*` functions in `src/store/useTradeStore.ts` strictly read-only.
  - Added `supabase/migrations/20261205_fix_rls.sql`, updated `scripts/setup-db.js`, and added `Settings > Security`.
- **Official Reference Data (`src/data/`)**:
  - Added `chargeRates.ts`, `lotSizes.ts`, `expiryCalendar.ts` sourced from Zerodha, Dhan, NSE, and BSE official pages (un-fetched brokers/MCX lots/holidays left `null`/`[]`).
- **Bug Fixes (`BUG-01` to `BUG-12`)**:
  - `BUG-01`, `BUG-11`: Fixed option/F&O detection via `isOptionContract` & `isFoDerivativeSymbol` (no more `CEAT`/`PERSISTENT` misclassification or `< 3000` price heuristic).
  - `BUG-02`, `BUG-03`: Exact sum of valid partial-exit legs (`qty > 0 && price > 0`) for sell value and flat-fee brokerage leg count.
  - `BUG-04`: Removed hardcoded `'vaccum grid'` brokerage override.
  - `BUG-05`: Extracted `src/utils/taxCategory.ts` with local YYYY-MM-DD parsing and short-trade exclusion from LTCG.
  - `BUG-06`: Hardened `scripts/setup-db.js` with `user_id` and `auth.uid() = user_id` RLS.
  - `BUG-07`, `BUG-10`: Added `src/utils/expiryHelper.ts` and `src/utils/lotSizeHelper.ts` with longest-key-first matching.
  - `BUG-08`: Added `src/utils/riskReward.ts` returning `actualRR` and `plannedRR` (`null` when SL=0/invalid).
  - `BUG-09`: Added optional `groupId` in `src/utils/tradeGrouping.ts` instead of merging unrelated trades with empty `entryTime`.
  - `BUG-12`: Added Yahoo Finance hostname allow-list in `api/yahoo-proxy.js`.
- **Improvements & UX**:
  - Extracted `useNiftyTicker`, `useNotifications`, and `useBackupPrompt` hooks from `src/App.tsx`; Nifty fallback starts at `null` (`"--"`).
  - Added `react-router-dom` URL routing for all app tabs.
  - Restricted `DEFAULT_BROKER_ACCOUNTS` to brand-new empty users and added `"Add your first account"` prompt when `brokerAccounts.length === 0`.
  - Added `Settings > Data` and `Settings > Reference data` tabs in `src/components/ProfileSettingsModal.tsx`.
  - Updated `README.md` and added SEO/Open Graph meta tags in `index.html`.


## 2026-12-05 — Latest Master Release (`ui/latest-master` -> `main`)

### मराठी सारांश (Marathi Summary)
- **कर गणना सुधारणा (Taxation Correctness)**: `taxRules.ts` मध्ये FY 2023-24 ते FY 2026-27 चे अधिकृत नियम व `docs/TAX_SOURCES.md` जोडले. FY 2023-24 स्लॅब, FY 2024-25 (23 जुलै 2024 तारीख विभाजन), आणि `isOptionContract` द्वारे अचूक ऑप्शन ओळख (`CEAT`/`PERSISTENT` सुरक्षित) लागू केली. 87A (STCG/LTCG असल्यास) व टर्नओव्हर पद्धतीवर `Needs CA review` बॅज, तसेच ऑडिट स्थिती (`Not likely` / `Likely - check with CA`) जोडली.
- **UI व लेआउट**: Dark-only थीम, नवीन आयकॉन्स, कॉम्पॅक्ट हेडर/डॅशबोर्ड, भारतीय चलन फॉरमॅटर, डेंसिटी टॉगल आणि समान फिल्टर पट्टी पूर्ण.

### English Technical Changelog
- **Taxation Engine & UI**: Extracted `computeTaxSummary` & `calculateNewRegimeTax` to `src/utils/taxationSummary.ts` with 10 unit/snapshot tests; added `src/data/taxRules.ts` & `docs/TAX_SOURCES.md` covering FY 2023-24 through FY 2026-27 (including 23 July 2024 CG rate split); fixed option detection via `isOptionContract`; added `Not likely` / `Likely - check with CA` audit badge and `Needs CA review` indicators for 87A & ICAI turnover method.
- **UI & Layout**: Dark-only enforcement, master-derived favicons/PWA icons, compact `<=56px` header with `<1280px` Status popover, 6-metric executive strip, grouped Profitability/Risk/Discipline cards, horizontal segment bars, emotional loss summary, `indianCurrency.ts`, `tdp_ui_density`, `<640px` expandable cards, and `PageFilterBar`.
