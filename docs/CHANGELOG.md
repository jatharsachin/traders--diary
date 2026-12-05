# TradeDiary Pro — Changelog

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
