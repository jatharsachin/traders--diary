# TradeDiary Pro — UI Modernisation Changelog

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
