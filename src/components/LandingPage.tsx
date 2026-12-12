import { useState } from 'react';
import {
  TrendingUp,
  ShieldCheck,
  Calculator,
  BookOpenCheck,
  Layers,
  Check,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  PlayCircle,
  Lock,
  LayoutDashboard,
  ListOrdered,
  Percent,
  Brain,
  Wallet,
  Copy,
  X,
} from 'lucide-react';
import logoImg from '../assets/tradediary_logo.webp';
import { SAAS_PLANS } from '../utils/subscriptionEntitlements';
import { LegalPages, type LegalDocType } from './LegalPages';
import { ThemeSwitch } from './ui/ThemeSwitch';
import { toast } from '../utils/toast';
import {
  LandingWhoIsItFor,
  LandingBrokerageCalculator,
  LandingComparisonTable,
  LandingQuickInquiryForm,
} from './LandingExtras';

interface LandingPageProps {
  onGetStarted: (mode?: 'signin' | 'signup') => void;
}

type TourTabId = 'dashboard' | 'logs' | 'taxation' | 'psychology' | 'ledger';

const TOUR_TABS: Array<{
  id: TourTabId;
  label: string;
  title: string;
  subtitle: string;
  screenshot: string;
  bullets: string[];
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    title: 'Executive P&L & Multi-Account Terminal',
    subtitle: 'See realized Net P&L, brokerage & statutory charges, win rate, max drawdown, and your live equity curve in one glance.',
    screenshot: '/screenshots/dashboard.png',
    bullets: [
      'Global account & FY filter controls every screen',
      'Account-wise performance cards across all your trading accounts',
      '1-click Privacy Mode to hide P&L amounts while sharing screens',
    ],
    icon: LayoutDashboard,
  },
  {
    id: 'logs',
    label: 'Trade Logs',
    title: 'Decluttered Logs & Hedged Spread Grouping',
    subtitle: 'Option spreads and multi-leg strategies stay grouped under one parent row with expandable individual legs.',
    screenshot: '/screenshots/logs.png',
    bullets: [
      'Expandable rows reveal brokerage, STT, GST, R:R, tags & notes',
      'Supports Equity, F&O, Commodity & Currency segments',
      'Contract Note reconciliation flags matched or missing trades',
    ],
    icon: ListOrdered,
  },
  {
    id: 'taxation',
    label: 'Taxation & ITR',
    title: 'Indian FY Taxation & Advance Tax Estimator',
    subtitle: 'Automatic FY-wise STCG (111A), LTCG (112A), F&O turnover, and 15 Jun / 15 Sep / 15 Dec / 15 Mar advance tax schedule.',
    screenshot: '/screenshots/taxation.png',
    bullets: [
      'FY 2024-25 23 July rate-split aware calculations',
      'Tax audit threshold indicator (₹1 Cr / ₹10 Cr limits)',
      'Clean A4 Print / PDF summary ready for your Chartered Accountant',
    ],
    icon: Percent,
  },
  {
    id: 'psychology',
    label: 'Psychology',
    title: 'Discipline Score & Mistake Leakage Audit',
    subtitle: 'Quantify exactly how much emotional trades (FOMO, revenge, early exit) cost your capital every month.',
    screenshot: '/screenshots/psychology.png',
    bullets: [
      'Tracks emotional P&L vs calm execution P&L',
      'Weekly Review journal with rules for next week',
      'Optional Risk Guard alerts when daily loss or trade limits breach',
    ],
    icon: Brain,
  },
  {
    id: 'ledger',
    label: 'Ledger & Holdings',
    title: 'Bank Ledger, Capital & Manual Investments',
    subtitle: 'Track deposits, withdrawals, subscription expenses, and manual ETF/Bond/Equity holdings in one clean ledger.',
    screenshot: '/screenshots/ledger.png',
    bullets: [
      'Separates trading P&L from capital additions/withdrawals',
      'Manual investment price tracking with zero forced overwrites',
      'Full JSON backup & export always available even on Free tier',
    ],
    icon: Wallet,
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Sign Up in 30 Seconds',
    desc: 'Create an account with Email or Google Sign-In and start your 1-month (30-day) Free Pro trial with no card required.',
  },
  {
    step: '02',
    title: 'Log Your Trades Manually',
    desc: 'Set up your trading accounts and log trades manually using Quick Entry or full details, with setup tags, psychology notes, and contract note reconciliation.',
  },
  {
    step: '03',
    title: 'Audit Discipline & FY Taxes',
    desc: 'Review your equity curve, spot mistake leakage, track bank ledger capital, and export CA-ready FY tax summaries.',
  },
];

const FEATURES = [
  {
    icon: <TrendingUp size={20} />,
    title: 'Multi-Account Analytics',
    desc: 'Track Equity, F&O, Commodity & Currency trades across multiple trading accounts with clean net P&L and equity curves.',
  },
  {
    icon: <Calculator size={20} />,
    title: 'Indian Tax & Brokerage Engine',
    desc: 'FY-wise STCG/LTCG, F&O turnover, STT, stamp duty, SEBI fees, and advance tax estimates ready for your CA.',
  },
  {
    icon: <BookOpenCheck size={20} />,
    title: 'Psychology & Mistakes Journal',
    desc: 'Log trade setups, emotional state, weekly reviews, and mistake leakage to protect discipline and capital.',
  },
  {
    icon: <Layers size={20} />,
    title: 'Ledger, Investments & Contract Notes',
    desc: 'Reconcile contract notes, manage bank ledger & capital adjustments, and track manual investment holdings.',
  },
  {
    icon: <ShieldCheck size={20} />,
    title: 'Isolated Cloud Sync & JSON Export',
    desc: 'Row-level isolated cloud storage with instant JSON backup and export — your trading history stays yours.',
  },
  {
    icon: <Lock size={20} />,
    title: 'Zero Data Lock-In Guarantee',
    desc: 'Even if a Pro plan expires, your historical trades, notes, and ledger remain safely readable and exportable during the 90-day grace window.',
  },
];

const FAQS = [
  {
    q: 'How does the 1-Month (30-Day) Free Trial work?',
    a: 'When you sign up with Email or Google, you automatically get a full 30-day (1-month) Pro trial with no card required upfront. Afterwards, you can upgrade to Quarterly or Yearly Pro, or continue on the Free plan.',
  },
  {
    q: 'What happens to my data if I leave or my plan expires?',
    a: 'Your data stays preserved in read-only mode for 90 days after expiry so you can review and export your full JSON backup anytime. Email reminders are sent before inactive cloud data cleanup after 90 days.',
  },
  {
    q: 'Does TradeDiary Pro place trades or give stock tips?',
    a: 'No. TradeDiary Pro is purely a personal trading journal, brokerage/tax estimator, and performance analytics tool.',
  },
  {
    q: 'Which market segments are supported?',
    a: 'You can track Indian Equity Delivery & Intraday, Index & Stock Futures & Options (F&O), Commodities, and Currency trades with segment-aware charges.',
  },
];

export function LandingPage({ onGetStarted }: LandingPageProps) {
  const [billingCycle, setBillingCycle] = useState<'quarterly' | 'yearly'>('quarterly');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocType | null>(null);
  const [activeTourTab, setActiveTourTab] = useState<TourTabId>('dashboard');
  const [zoomedScreenshot, setZoomedScreenshot] = useState<{ src: string; title: string } | null>(null);
  const [showOfferBanner, setShowOfferBanner] = useState(true);

  const activeTourIndex = TOUR_TABS.findIndex((t) => t.id === activeTourTab);
  const activeTour = TOUR_TABS[activeTourIndex] || TOUR_TABS[0];

  const handleStepTour = (dir: -1 | 1) => {
    const nextIdx = (activeTourIndex + dir + TOUR_TABS.length) % TOUR_TABS.length;
    setActiveTourTab(TOUR_TABS[nextIdx].id);
  };

  return (
    <div
      style={{
        minHeight: '100dvh',
        background: 'var(--bg)',
        color: 'var(--text)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Early-Bird Launch Offer Banner */}
      {showOfferBanner && (
        <div
          style={{
            background: 'var(--profit-bg)',
            borderBottom: '1px solid var(--profit-border)',
            padding: '8px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            fontSize: '0.82rem',
            color: 'var(--text)',
          }}
        >
          <span>
            <strong style={{ color: 'var(--profit)' }}>Launch Offer:</strong> Get <strong>20% OFF</strong> Pro Quarterly or Yearly with code{' '}
            <code style={{ padding: '2px 6px', borderRadius: '4px', background: 'var(--surface)', border: '1px solid var(--border)', fontWeight: 800 }}>LAUNCH20</code>
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.74rem', padding: '3px 9px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText('LAUNCH20');
                toast.success('Coupon LAUNCH20 copied!');
              } catch {
                toast.info('Use coupon code: LAUNCH20');
              }
            }}
          >
            <Copy size={12} /> Copy Code
          </button>
          <button
            type="button"
            onClick={() => setShowOfferBanner(false)}
            aria-label="Dismiss launch offer banner"
            style={{ background: 'transparent', border: 'none', color: 'var(--muted)', cursor: 'pointer', padding: '2px' }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Top Nav (uses surface tokens for both Dark and Light themes) */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          backdropFilter: 'blur(14px)',
          background: 'var(--surface)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div
          style={{
            maxWidth: '1180px',
            margin: '0 auto',
            padding: '12px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img src={logoImg} alt="TradeDiary Pro" style={{ width: '34px', height: '34px', borderRadius: '8px' }} />
            <div>
              <span style={{ fontWeight: 800, fontSize: '1.08rem', letterSpacing: '-0.02em', display: 'block', lineHeight: 1.1, color: 'var(--text)' }}>
                TradeDiary Pro
              </span>
              <span style={{ fontSize: '0.68rem', color: 'var(--muted)', letterSpacing: '0.02em' }}>
                Indian Trading Journal &amp; Tax Terminal
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <a href="#tour" style={{ color: 'var(--muted)', textDecoration: 'none', fontSize: '0.88rem', fontWeight: 600 }}>
              Software Tour
            </a>
            <a href="#features" style={{ color: 'var(--muted)', textDecoration: 'none', fontSize: '0.88rem', fontWeight: 600 }}>
              Features
            </a>
            <a href="#pricing" style={{ color: 'var(--muted)', textDecoration: 'none', fontSize: '0.88rem', fontWeight: 600 }}>
              Pricing
            </a>
            <ThemeSwitch />
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onGetStarted('signin')}
              style={{ padding: '7px 14px', fontSize: '0.86rem' }}
            >
              Sign In
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onGetStarted('signup')}
              style={{ padding: '7px 14px', fontSize: '0.86rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              Start 1-Month Trial <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </header>

      <main style={{ flex: 1 }}>
        {/* Hero Banner with Trading Candlestick & Equity Grid Background */}
        <section
          style={{
            position: 'relative',
            overflow: 'hidden',
            borderBottom: '1px solid var(--border)',
            background: 'radial-gradient(circle at 50% 0%, var(--accent-subtle) 0%, var(--bg) 68%)',
          }}
        >
          {/* Trading Chart SVG Backdrop */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 380"
            preserveAspectRatio="none"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              opacity: 0.22,
              pointerEvents: 'none',
            }}
          >
            {/* Subtle Terminal Grid */}
            <g stroke="var(--border-strong)" strokeWidth="1" strokeDasharray="4 6">
              <line x1="0" y1="80" x2="1200" y2="80" />
              <line x1="0" y1="160" x2="1200" y2="160" />
              <line x1="0" y1="240" x2="1200" y2="240" />
              <line x1="0" y1="320" x2="1200" y2="320" />
              <line x1="200" y1="0" x2="200" y2="380" />
              <line x1="450" y1="0" x2="450" y2="380" />
              <line x1="750" y1="0" x2="750" y2="380" />
              <line x1="1000" y1="0" x2="1000" y2="380" />
            </g>
            {/* Equity Trendline */}
            <path
              d="M0 320 L110 290 L220 302 L340 245 L460 260 L580 198 L700 212 L820 148 L950 162 L1080 95 L1200 62"
              fill="none"
              stroke="var(--profit)"
              strokeWidth="2.4"
            />
            {/* Candlestick Silhouettes */}
            {[
              { x: 90, y1: 250, y2: 315, bodyY: 268, h: 28, up: true },
              { x: 165, y1: 235, y2: 300, bodyY: 252, h: 26, up: false },
              { x: 250, y1: 220, y2: 292, bodyY: 236, h: 34, up: true },
              { x: 340, y1: 195, y2: 265, bodyY: 210, h: 32, up: true },
              { x: 430, y1: 205, y2: 278, bodyY: 222, h: 30, up: false },
              { x: 770, y1: 135, y2: 215, bodyY: 152, h: 36, up: true },
              { x: 860, y1: 120, y2: 190, bodyY: 138, h: 28, up: false },
              { x: 955, y1: 95, y2: 170, bodyY: 112, h: 36, up: true },
              { x: 1055, y1: 72, y2: 145, bodyY: 88, h: 34, up: true },
              { x: 1135, y1: 55, y2: 125, bodyY: 68, h: 32, up: true },
            ].map((c) => (
              <g key={c.x}>
                <line x1={c.x} y1={c.y1} x2={c.x} y2={c.y2} stroke={c.up ? 'var(--profit)' : 'var(--loss)'} strokeWidth="2" />
                <rect x={c.x - 6} y={c.bodyY} width="12" height={c.h} rx="2" fill={c.up ? 'var(--profit)' : 'var(--loss)'} />
              </g>
            ))}
          </svg>

          <div
            style={{
              position: 'relative',
              zIndex: 1,
              maxWidth: '1080px',
              margin: '0 auto',
              padding: '62px 20px 48px',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 13px',
                borderRadius: '999px',
                border: '1px solid var(--profit-border)',
                background: 'var(--profit-bg)',
                fontSize: '0.78rem',
                color: 'var(--profit)',
                marginBottom: '18px',
                fontWeight: 700,
              }}
            >
              <Sparkles size={14} /> Built for Indian Equity, F&amp;O, Commodity &amp; Currency Traders
            </div>

            <h1
              style={{
                fontSize: 'clamp(2.05rem, 4.5vw, 3.45rem)',
                lineHeight: 1.1,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                margin: '0 auto 18px',
                maxWidth: '860px',
                color: 'var(--text)',
              }}
            >
              Turn Every Trade Into Clear Data, Discipline &amp; Tax-Ready Clarity
            </h1>

            <p
              style={{
                fontSize: '1.06rem',
                lineHeight: 1.65,
                color: 'var(--muted)',
                maxWidth: '700px',
                margin: '0 auto 28px',
              }}
            >
              TradeDiary Pro combines multi-account trade logging, Indian brokerage &amp; FY taxation estimates,
              psychology audits, and bank ledger reconciliation in one fast trading journal.
            </p>

            <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onGetStarted('signup')}
                style={{ padding: '12px 24px', fontSize: '0.98rem', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              >
                Start 1-Month Free Trial <ArrowRight size={17} />
              </button>
              <a
                href="#tour"
                className="btn btn-secondary"
                style={{ padding: '12px 22px', fontSize: '0.98rem', display: 'inline-flex', alignItems: 'center', gap: '8px', textDecoration: 'none' }}
              >
                <PlayCircle size={17} /> Take Interactive Tour
              </a>
            </div>

            <div
              style={{
                marginTop: '22px',
                display: 'flex',
                justifyContent: 'center',
                flexWrap: 'wrap',
                gap: '10px 20px',
                fontSize: '0.82rem',
                color: 'var(--muted)',
                fontWeight: 500,
              }}
            >
              <span>✓ 30-Day Pro Trial (No Card)</span>
              <span>✓ Google Sign-In Ready</span>
              <span>✓ FY Tax &amp; Brokerage Engine</span>
              <span>✓ 90-Day Grace &amp; JSON Export</span>
            </div>
          </div>
        </section>

        {/* Interactive Software Tour */}
        <section id="tour" style={{ maxWidth: '1140px', margin: '0 auto', padding: '40px 20px 54px' }}>
          <div style={{ textAlign: 'center', marginBottom: '22px' }}>
            <h2 style={{ fontSize: '1.7rem', fontWeight: 800, margin: '0 0 8px', color: 'var(--text)' }}>
              Interactive Software Tour
            </h2>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.94rem' }}>
              Click any module below to inspect actual TradeDiary Pro screens (with sample demo data) before you sign up.
            </p>
          </div>

          {/* Tour Tabs */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '18px' }}>
            {TOUR_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.id === activeTourTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTourTab(tab.id)}
                  className={isActive ? 'btn btn-primary' : 'btn btn-secondary'}
                  style={{ fontSize: '0.84rem', padding: '8px 14px', display: 'inline-flex', alignItems: 'center', gap: '7px' }}
                >
                  <Icon size={15} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Terminal Preview Frame */}
          <div
            className="glass-card"
            style={{
              borderRadius: '18px',
              border: '1px solid var(--border-strong)',
              background: 'var(--surface)',
              overflow: 'hidden',
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            {/* Window Top Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 16px',
                borderBottom: '1px solid var(--border)',
                background: 'var(--surface-elevated)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ef4444', display: 'inline-block' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                <span style={{ marginLeft: '10px', fontSize: '0.76rem', color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                  tradediary-pro / {activeTour.id} (Demo Preview)
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button type="button" className="btn btn-secondary" style={{ padding: '4px 8px' }} onClick={() => handleStepTour(-1)} aria-label="Previous tour screen">
                  <ChevronLeft size={14} />
                </button>
                <span style={{ fontSize: '0.74rem', color: 'var(--muted)', fontVariantNumeric: 'tabular-nums' }}>
                  {activeTourIndex + 1} / {TOUR_TABS.length}
                </span>
                <button type="button" className="btn btn-secondary" style={{ padding: '4px 8px' }} onClick={() => handleStepTour(1)} aria-label="Next tour screen">
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>

            {/* Tour Body: Left explanation + Right actual screenshot */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                gap: '20px',
                padding: '22px',
                alignItems: 'center',
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: 'var(--profit)',
                  }}
                >
                  Step {activeTourIndex + 1} of {TOUR_TABS.length} • {activeTour.label}
                </span>
                <h3 style={{ margin: '8px 0 10px', fontSize: '1.32rem', fontWeight: 800, color: 'var(--text)' }}>{activeTour.title}</h3>
                <p style={{ margin: '0 0 16px', fontSize: '0.92rem', color: 'var(--muted)', lineHeight: 1.6 }}>
                  {activeTour.subtitle}
                </p>
                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 18px', display: 'flex', flexDirection: 'column', gap: '9px' }}>
                  {activeTour.bullets.map((b) => (
                    <li key={b} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.88rem', color: 'var(--text)' }}>
                      <Check size={16} style={{ color: 'var(--profit)', marginTop: '2px', flexShrink: 0 }} />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onGetStarted('signup')}
                  style={{ fontSize: '0.86rem', padding: '9px 16px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  Try This Free for 1 Month <ArrowRight size={14} />
                </button>
              </div>

              {/* Actual Software Screenshot Preview */}
              <div
                style={{
                  borderRadius: '12px',
                  border: '1px solid var(--border-strong)',
                  background: 'var(--surface-elevated)',
                  overflow: 'hidden',
                  cursor: 'zoom-in',
                  position: 'relative',
                }}
                onClick={() => setZoomedScreenshot({ src: activeTour.screenshot, title: activeTour.title })}
                title="Click to view full-size screenshot"
              >
                <img
                  src={activeTour.screenshot}
                  alt={`TradeDiary Pro — ${activeTour.label} screenshot`}
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                />
                <div
                  style={{
                    padding: '7px 12px',
                    fontSize: '0.74rem',
                    color: 'var(--muted)',
                    borderTop: '1px solid var(--border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    background: 'var(--surface)',
                  }}
                >
                  <span>Actual App Screen ({activeTour.label} • Demo Data)</span>
                  <span style={{ color: 'var(--accent)', fontWeight: 700 }}>Click to enlarge ↗</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step How It Works */}
        <section style={{ maxWidth: '1120px', margin: '0 auto', padding: '16px 20px 52px' }}>
          <h2 style={{ textAlign: 'center', fontSize: '1.65rem', fontWeight: 800, marginBottom: '24px', color: 'var(--text)' }}>
            How TradeDiary Pro Works in 3 Simple Steps
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="glass-card"
                style={{ padding: '22px', borderRadius: '14px', border: '1px solid var(--border)', background: 'var(--surface)' }}
              >
                <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--profit)', fontFamily: 'var(--font-mono)', marginBottom: '8px' }}>
                  STEP {item.step}
                </div>
                <h3 style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 700, color: 'var(--text)' }}>{item.title}</h3>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.6 }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Who Is This For */}
        <LandingWhoIsItFor />

        {/* Interactive Brokerage & Break-Even Mini Calculator */}
        <LandingBrokerageCalculator />

        {/* Features */}
        <section id="features" style={{ maxWidth: '1120px', margin: '0 auto', padding: '16px 20px 52px' }}>
          <h2 style={{ textAlign: 'center', fontSize: '1.65rem', fontWeight: 800, marginBottom: '26px', color: 'var(--text)' }}>
            Everything Serious Traders Track Daily
          </h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '16px',
            }}
          >
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="glass-card"
                style={{
                  padding: '20px',
                  borderRadius: '14px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface)',
                }}
              >
                <div style={{ color: 'var(--accent)', marginBottom: '10px' }}>{f.icon}</div>
                <h3 style={{ fontSize: '1.02rem', fontWeight: 700, margin: '0 0 8px', color: 'var(--text)' }}>{f.title}</h3>
                <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.55, color: 'var(--muted)' }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" style={{ maxWidth: '940px', margin: '0 auto', padding: '24px 20px 56px' }}>
          <div style={{ textAlign: 'center', marginBottom: '24px' }}>
            <h2 style={{ fontSize: '1.7rem', fontWeight: 800, margin: '0 0 10px', color: 'var(--text)' }}>Simple, Transparent Pricing</h2>
            <p style={{ color: 'var(--muted)', margin: '0 0 18px', fontSize: '0.95rem' }}>
              Start with a 1-month (30-day) Pro trial. Switch or cancel anytime.
            </p>
            <div
              style={{
                display: 'inline-flex',
                padding: '4px',
                borderRadius: '10px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                gap: '4px',
              }}
            >
              <button
                type="button"
                className={billingCycle === 'quarterly' ? 'btn btn-primary' : 'btn btn-secondary'}
                onClick={() => setBillingCycle('quarterly')}
                style={{ padding: '6px 14px', fontSize: '0.85rem' }}
              >
                Quarterly (3 Months)
              </button>
              <button
                type="button"
                className={billingCycle === 'yearly' ? 'btn btn-primary' : 'btn btn-secondary'}
                onClick={() => setBillingCycle('yearly')}
                style={{ padding: '6px 14px', fontSize: '0.85rem' }}
              >
                Yearly (Best Value)
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '18px',
            }}
          >
            {/* Free */}
            <div
              className="glass-card"
              style={{
                padding: '24px',
                borderRadius: '16px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: '1.2rem', color: 'var(--text)' }}>{SAAS_PLANS.free.name}</h3>
                <div style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '16px', fontVariantNumeric: 'tabular-nums', color: 'var(--text)' }}>
                  ₹0 <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--muted)' }}>/ forever</span>
                </div>
                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {SAAS_PLANS.free.features.map((item) => (
                    <li key={item} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: 'var(--text)' }}>
                      <Check size={16} style={{ color: 'var(--profit)', flexShrink: 0 }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button type="button" className="btn btn-secondary" onClick={() => onGetStarted('signup')} style={{ width: '100%', padding: '10px' }}>
                Get Started Free
              </button>
            </div>

            {/* Pro */}
            <div
              className="glass-card"
              style={{
                padding: '24px',
                borderRadius: '16px',
                border: '1.5px solid var(--profit)',
                background: 'var(--surface)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--text)' }}>{SAAS_PLANS.pro.name}</h3>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      padding: '3px 9px',
                      borderRadius: '999px',
                      background: 'var(--profit-bg)',
                      color: 'var(--profit)',
                    }}
                  >
                    1-Month Free Trial
                  </span>
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '16px', fontVariantNumeric: 'tabular-nums', color: 'var(--text)' }}>
                  ₹{billingCycle === 'quarterly' ? SAAS_PLANS.pro.quarterlyInr : SAAS_PLANS.pro.yearlyInr.toLocaleString('en-IN')}{' '}
                  <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--muted)' }}>
                    / {billingCycle === 'quarterly' ? '3 months' : 'year'}
                  </span>
                </div>
                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {SAAS_PLANS.pro.features.map((item) => (
                    <li key={item} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', color: 'var(--text)' }}>
                      <Check size={16} style={{ color: 'var(--profit)', flexShrink: 0 }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button type="button" className="btn btn-primary" onClick={() => onGetStarted('signup')} style={{ width: '100%', padding: '10px' }}>
                Start 1-Month Pro Trial
              </button>
            </div>
          </div>
        </section>

        {/* Free vs Pro Feature Comparison Table */}
        <LandingComparisonTable />

        {/* User Data & Retention Agreement */}
        <section style={{ maxWidth: '940px', margin: '0 auto', padding: '0 20px 44px' }}>
          <div
            className="glass-card"
            style={{
              padding: '22px 24px',
              borderRadius: '16px',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'var(--text)' }}>
                Clear Data Retention &amp; User Agreement
              </h3>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ fontSize: '0.78rem', padding: '5px 12px' }}
                onClick={() => setActiveLegalDoc('retention')}
              >
                Read Full Agreement
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', fontSize: '0.86rem' }}>
              <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}>
                <strong style={{ color: 'var(--profit)' }}>Active / 30-Day Trial</strong>
                <p style={{ margin: '6px 0 0', color: 'var(--muted)', lineHeight: 1.5 }}>
                  Full cloud sync across devices for all your trades, notes, ledger &amp; tax summaries.
                </p>
              </div>
              <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}>
                <strong style={{ color: 'var(--warning)' }}>90-Day Post-Expiry Grace Window</strong>
                <p style={{ margin: '6px 0 0', color: 'var(--muted)', lineHeight: 1.5 }}>
                  If you leave or your plan expires, your cloud data stays safe in read-only mode for <strong>90 days</strong> with instant JSON export.
                </p>
              </div>
              <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}>
                <strong style={{ color: 'var(--accent)' }}>After 90 Days Inactivity</strong>
                <p style={{ margin: '6px 0 0', color: 'var(--muted)', lineHeight: 1.5 }}>
                  Email reminders are sent 30 days &amp; 7 days prior. Inactive expired accounts are cleaned up after 90 days to keep database storage fast.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section style={{ maxWidth: '800px', margin: '0 auto', padding: '16px 20px 52px' }}>
          <h2 style={{ textAlign: 'center', fontSize: '1.45rem', fontWeight: 800, marginBottom: '20px', color: 'var(--text)' }}>
            Frequently Asked Questions
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="glass-card"
                  style={{ borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--surface)', overflow: 'hidden' }}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    style={{
                      width: '100%',
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text)',
                      padding: '14px 18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      textAlign: 'left',
                      fontWeight: 600,
                      cursor: 'pointer',
                      fontSize: '0.95rem',
                    }}
                  >
                    <span>{faq.q}</span>
                    {isOpen ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                  </button>
                  {isOpen && (
                    <div style={{ padding: '0 18px 14px', fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.55 }}>
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom CTA */}
        <section style={{ maxWidth: '960px', margin: '0 auto', padding: '0 20px 44px' }}>
          <div
            className="glass-card"
            style={{
              padding: '32px 24px',
              borderRadius: '18px',
              border: '1px solid var(--profit-border)',
              background: 'var(--surface)',
              textAlign: 'center',
            }}
          >
            <h2 style={{ margin: '0 0 10px', fontSize: '1.55rem', fontWeight: 800, color: 'var(--text)' }}>
              Ready to Build Real Trading Discipline?
            </h2>
            <p style={{ margin: '0 auto 20px', maxWidth: '580px', fontSize: '0.94rem', color: 'var(--muted)' }}>
              Start your 1-month free Pro trial today with Google or Email sign-up. Your journal data always stays yours.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onGetStarted('signup')}
              style={{ padding: '11px 24px', fontSize: '0.95rem', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
            >
              Create Free Account <ArrowRight size={16} />
            </button>
          </div>
        </section>

        {/* Quick Inquiry Form */}
        <LandingQuickInquiryForm />
      </main>

      {/* Footer */}
      <footer
        style={{
          borderTop: '1px solid var(--border)',
          padding: '24px 20px',
          background: 'var(--surface)',
        }}
      >
        <div
          style={{
            maxWidth: '1140px',
            margin: '0 auto',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '14px',
            fontSize: '0.84rem',
            color: 'var(--muted)',
          }}
        >
          <span>© {new Date().getFullYear()} TradeDiary Pro. Personal Trading Journal &amp; Analytics.</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px' }}>
            {(['privacy', 'terms', 'retention', 'refund', 'contact', 'disclaimer'] as LegalDocType[]).map((doc) => (
              <button
                key={doc}
                type="button"
                onClick={() => setActiveLegalDoc(doc)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  color: 'var(--muted)',
                  cursor: 'pointer',
                  fontSize: '0.84rem',
                  textDecoration: 'underline',
                }}
              >
                {doc === 'privacy'
                  ? 'Privacy Policy'
                  : doc === 'terms'
                  ? 'Terms & Conditions'
                  : doc === 'retention'
                  ? 'Data Retention Agreement'
                  : doc === 'refund'
                  ? 'Refund Policy'
                  : doc === 'contact'
                  ? 'Contact & Support'
                  : 'SEBI & Tax Disclaimer'}
              </button>
            ))}
          </div>
        </div>
      </footer>

      {zoomedScreenshot && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomedScreenshot(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1300,
            background: 'rgba(6, 8, 13, 0.88)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div style={{ maxWidth: '1220px', width: '100%', borderRadius: '14px', overflow: 'hidden', border: '1px solid var(--border-strong)' }}>
            <img src={zoomedScreenshot.src} alt={zoomedScreenshot.title} style={{ width: '100%', height: 'auto', display: 'block' }} />
          </div>
          <div style={{ marginTop: '10px', fontSize: '0.82rem', color: '#e2e8f0' }}>
            {zoomedScreenshot.title} • Click anywhere to close
          </div>
        </div>
      )}

      <LegalPages
        activeDoc={activeLegalDoc}
        onClose={() => setActiveLegalDoc(null)}
        onSelectDoc={(doc) => setActiveLegalDoc(doc)}
      />
    </div>
  );
}
