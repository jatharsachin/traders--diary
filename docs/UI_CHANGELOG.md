# TradeDiary Pro — UI Modernisation Changelog

## 2026-12-05 — UI Upgrades V1–V12 (`ui/upgrades-v3` -> `main`)

### मराठी सारांश (Marathi Summary)
- **V1 (Heatmap → DayBook)**: डॅशबोर्डवरील हीटमॅपमधील कोणत्याही दिवसावर क्लिक केल्यास थेट त्या तारखेचा **DayBook** उघडतो.
- **V2 (Equity Curve Drawdown)**: इक्विटी कर्व्हवर चालू शिखराखालील (running peak) ड्रॉडाऊन भाग हलक्या लाल रंगात दाखवला आहे आणि जास्तीत जास्त ड्रॉडाऊनचा बिंदू, रक्कम व तारखा दाखवल्या आहेत.
- **V3 (Metric Sparkline & Comparison)**: मुख्य Net P&L कार्डवर मागील ३० ट्रेडिंग दिवसांची स्पार्कलाइन आणि मागील महिन्याशी तुलनात्मक बॅज जोडला आहे.
- **V4 (Shared Date-Range Picker)**: `DayBook` मध्ये `Today`, `This week`, `This month`, `This FY`, `Last FY`, `Custom` प्रीसेट्ससह `DateRangePicker` जोडला आहे.
- **V5 (Trade Logger जलद नोंदी)**: आधीच्या ट्रेड्समधील सिम्बॉल्सचे ऑटोकम्प्लीट (`datalist`), `"Copy last trade"` बटण (फक्त सिम्बॉल/सेगमेंट/प्रॉडक्ट/खाते/रणनीती; रक्कम किंवा तारीख नाही), `Enter` ने सबमिट व `Esc` ने बंद करणे जोडले आहे.
- **V6 (Keyboard Shortcuts)**: `N` (नवीन ट्रेड), `/` (शोध किंवा Command Palette), `?` (शॉर्टकट्स यादी मॉडेल), `Esc` (मॉडेल बंद करणे) — इनपुटमध्ये टाइप करताना हे शॉर्टकट्स बंद राहतात.
- **V7 (Command Palette शोध)**: आता सिम्बॉल, रणनीतीसोबतच **mistake tags** आणि **notes** मधूनही शोध घेता येतो आणि `Enter` ने थेट ट्रेड उघडतो.
- **V8 (Table Column Chooser & Export CSV)**: `TradeTable` मध्ये कॉलम निवडणारा Column Chooser (`tdp_ui_cols_trades` की मध्ये जतन) आणि फक्त दिसणारे फिल्टर केलेले रो/कॉलम्स एक्सपोर्ट करणारे `Export CSV` बटण जोडले आहे.
- **V9 (Header Sync Indicator)**: हेडरमध्ये `Synced / Pending / Offline / Error` स्थिती दाखवणारा बॅज व शेवटच्या सिंक वेळेचा टूलटिप जोडला आहे.
- **V10 (Undo Delete)**: *वगळले (`COULD NOT DO`)* — स्टोअरमधील `addTrade` नवीन `id` तयार करते आणि हिशेब पुन्हा मोजते; जुना डेटा किंवा लॉजिक न बदलण्याच्या नियमामुळे हे टाळले.
- **V11 (Mistakes Bar Chart & Filter)**: `MistakesJournal` मध्ये चुकांच्या टॅग्सचा (Count व Net Loss नुसार) आडवा बार चार्ट जोडला असून त्यावर क्लिक केल्यास संबंधित ट्रेड्स फिल्टर होतात.
- **V12 (Taxation Print View)**: `print.css` द्वारे फक्त प्रिंटसाठी पांढरी पार्श्वभूमी, लपवलेले नेव्हिगेशन, पेज ब्रेक्स, tabular संख्या आणि `"Print / Save as PDF"` बटण जोडले आहे.

### English Summary (V1–V12)
- Implemented V1–V9, V11, and V12 without modifying any user data, `localStorage` data keys, Supabase rows, or business calculations.
- Skipped V10 (recorded under `COULD NOT DO` in `docs/UI_PLAN.md`) because `addTrade` generates a new `id` and recalculates stored fields.
- Screenshots at 1440px and 390px saved under `docs/ui-shots/v3/`.

---

## 2026-12-05 (`ui/modernise` -> `main`)

### मराठी सारांश (Marathi Summary)
- **डिझाइन सिस्टीम आणि थीम (`src/styles/tokens.css`, `src/styles/ui.css`, `src/utils/uiTheme.ts`)**:
  - संपूर्ण ॲपसाठी एकच टोकन सिस्टीम तयार केली आहे (Dark मोड डिफॉल्ट + स्वच्छ Light मोड).
  - हेडर आणि लॉगिन पानावर **Theme Toggle** (`Dark / Light / System`) जोडला आहे, ज्याची निवड नवीन `tdp_ui_theme` की मध्ये जतन होते (जुना कोणताही डेटा बदलत नाही).
  - मुख्य बटणे व अ‍ॅक्टिव्ह स्थितीसाठी `#6B4FE7` अ‍ॅक्सेंट रंग, नफ्यासाठी हिरवा (`--profit`) आणि तोट्यासाठी लाल (`--loss`) रंग वापरले आहेत.
  - सर्व संख्या, पैसे आणि तक्त्यांमध्ये `JetBrains Mono` व `tabular-nums` वापरल्याने आकडे अचूक एका रेषेत दिसतात.
- **पुनर्वापर करता येणारे UI घटक (`src/components/ui/`)**:
  - `Button`, `IconButton`, `Card`, `Badge`, `Input`, `Select`, `Modal`, `Tooltip`, `Tabs`, `Table`, `EmptyState`, `Skeleton`, `ThemeToggle` आणि टोकन-आधारित `ToastContainer`.
- **बदललेल्या स्क्रीन्स (Screens Redesigned)**:
  - **App Shell & AuthScreen** (`src/App.tsx`, `src/components/AuthScreen.tsx`): सजावटीचे macOS डॉट्स, सोनेरी ग्रेडियंट व emojis काढून स्वच्छ हेडर व `ThemeToggle` जोडला.
    - Before (1440px / 390px): `docs/ui-shots/auth-before-1440.png`, `docs/ui-shots/auth-before-390.png`
    - After (1440px / 390px): `docs/ui-shots/auth-after-1440.png`, `docs/ui-shots/auth-after-390.png`
  - **Dashboard** (`src/components/Dashboard.tsx`): टोकन-आधारित स्ट्रीक प्रोग्रेस बार, थीम-सुसंगत Recharts ग्रिडलाइन्स, सेगमेंट ड्रॉपडाऊनमधील emojis काढले.
  - **Trade Logger** (`src/components/TradeLogger.tsx`), **Calendar** (`src/components/TradingCalendar.tsx`), **DayBook** (`src/components/DayBook.tsx`), **Ledger** (`src/components/Ledger.tsx`), **Taxation** (`src/components/Taxation.tsx`), **Strategy Manager** (`src/components/StrategyManager.tsx`), **Settings** (`src/components/ProfileSettingsModal.tsx`), **Command Palette** (`src/components/CommandPalette.tsx`): सर्व हार्डकोडेड गडद रंग व emojis काढून `--surface-subtle`, `--surface-hover`, `--border`, `--accent-subtle`, `--profit`, `--loss` टोकन्स वापरले.

---

### English Technical Summary
- **Design System & Theme**: Added `src/styles/tokens.css`, `src/styles/ui.css`, `src/utils/uiTheme.ts` (`tdp_ui_theme`), and shared primitives in `src/components/ui/`.
- **App Shell & Screens**: Restyled `AuthScreen`, `App.tsx` shell, `ToastContainer`, `Dashboard`, `TradeLogger`, `TradingCalendar`, `DayBook`, `Ledger`, `Taxation`, `StrategyManager`, `ProfileSettingsModal`, and `CommandPalette` using semantic tokens, `tabular-nums`, accessible focus rings, `120–180ms` transitions, and `prefers-reduced-motion`.
- **Zero Logic / Data Changes**: All calculations, `localStorage` data keys, Supabase mappings, and routes remain 100% untouched.
