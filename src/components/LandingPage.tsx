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
} from 'lucide-react';
import logoImg from '../assets/tradediary_logo.webp';
import { SAAS_PLANS } from '../utils/subscriptionEntitlements';
import { BROKER_LOGOS } from '../utils/brandLogos';
import { LegalPages, type LegalDocType } from './LegalPages';

interface LandingPageProps {
  onGetStarted: (mode?: 'signin' | 'signup') => void;
}

type TourTabId = 'dashboard' | 'logs' | 'taxation' | 'psychology' | 'ledger';

const TOUR_TABS: Array<{
  id: TourTabId;
  label: string;
  title: string;
  subtitle: string;
  bullets: string[];
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    title: 'Executive P&L & Multi-Broker Terminal',
    subtitle: 'See realized Net P&L, brokerage & statutory charges, win rate, max drawdown, and your live equity curve in one glance.',
    bullets: [
      'Global account & FY filter controls every screen',
      'Broker-wise performance cards (Zerodha, Dhan, Upstox, Fyers, etc.)',
      '1-click Privacy Mode to hide P&L amounts while sharing screens',
    ],
    icon: LayoutDashboard,
  },
  {
    id: 'logs',
    label: 'Trade Logs',
    title: 'Decluttered Logs & Hedged Spread Grouping',
    subtitle: 'Option spreads and multi-leg strategies stay grouped under one parent row with expandable individual legs.',
    bullets: [
      'Expandable rows reveal brokerage, STT, GST, R:R, tags & notes',
      'Supports Equity, F&O, MCX Commodity & Currency segments',
      'Contract Note reconciliation flags matched or missing trades',
    ],
    icon: ListOrdered,
  },
  {
    id: 'taxation',
    label: 'Taxation & ITR',
    title: 'Indian FY Taxation & Advance Tax Estimator',
    subtitle: 'Automatic FY-wise STCG (111A), LTCG (112A), F&O turnover, and 15 Jun / 15 Sep / 15 Dec / 15 Mar advance tax schedule.',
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
    desc: 'Create an account with Email or Google Sign-In. Enable TOTP 2FA in Settings for extra security. Start your 1-month Pro trial immediately.',
  },
  {
    step: '02',
    title: 'Log or Import Your Trades',
    desc: 'Add your broker accounts, log trades manually with Quick Entry, or import/reconcile broker tradebooks & contract notes.',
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
    title: 'Multi-Broker Analytics',
    desc: 'Track Equity, F&O, Commodity & Currency trades across multiple brokers with clean net P&L and equity curves.',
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
    desc: 'Reconcile broker contract notes, manage bank ledger & capital adjustments, and track manual investment holdings.',
  },
  {
    icon: <ShieldCheck size={20} />,
    title: '2FA Security & Always-Exportable Data',
    desc: 'Protect your journal with Google Sign-In, TOTP Two-Factor Authentication (2FA), row-level isolation, and instant JSON export.',
  },
  {
    icon: <Lock size={20} />,
    title: 'Zero Data Lock-In Guarantee',
    desc: 'Even if a Pro plan expires, your historical trades, notes, and ledger remain safely readable and exportable forever.',
  },
];

const FAQS = [
  {
    q: 'How does the 1-Month (30-Day) Free Trial work?',
    a: 'When you sign up with Email or Google, you automatically get a full 30-day (1-month) Pro trial with no card required upfront. Afterwards, you can upgrade to Pro or continue on the Free plan.',
  },
  {
    q: 'Will my old trades be deleted if my Pro plan expires?',
    a: 'Never. All your historical trades, notes, ledger entries, and investments remain safe, readable, and exportable in JSON format.',
  },
  {
    q: 'Does TradeDiary Pro place trades or give stock tips?',
    a: 'No. TradeDiary Pro is purely a personal trading journal, brokerage/tax estimator, and performance analytics tool.',
  },
  {
    q: 'How is my account protected against unauthorized access?',
    a: 'Every account supports Supabase Row-Level Security (RLS), Google OAuth, and optional TOTP Two-Factor Authentication (2FA) via Google Authenticator or Authy.',
  },
];

const SUPPORTED_BROKERS = ['Zerodha', 'Dhan', 'Upstox', 'Fyers', 'Angel One', 'Groww', 'Kotak Neo'] as const;

export function LandingPage({ onGetStarted }: LandingPageProps) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocType | null>(null);
  const [activeTourTab, setActiveTourTab] = useState<TourTabId>('dashboard');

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
        background: 'radial-gradient(circle at 50% -10%, rgba(16, 185, 129, 0.12) 0%, var(--bg) 42%)',
        color: 'var(--text)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Nav */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          backdropFilter: 'blur(14px)',
          background: 'rgba(11, 13, 18, 0.86)',
          borderBottom: '1px solid var(--border-color)',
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
              <span style={{ fontWeight: 800, fontSize: '1.08rem', letterSpacing: '-0.02em', display: 'block', lineHeight: 1.1 }}>
                TradeDiary Pro
              </span>
              <span style={{ fontSize: '0.68rem', color: 'var(--muted)', letterSpacing: '0.02em' }}>
                Indian Trading Journal &amp; Tax Terminal
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <a href="#tour" style={{ color: 'var(--muted)', textDecoration: 'none', fontSize: '0.88rem', fontWeight: 500 }}>
              Software Tour
            </a>
            <a href="#features" style={{ color: 'var(--muted)', textDecoration: 'none', fontSize: '0.88rem', fontWeight: 500 }}>
              Features
            </a>
            <a href="#pricing" style={{ color: 'var(--muted)', textDecoration: 'none', fontSize: '0.88rem', fontWeight: 500 }}>
              Pricing
            </a>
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
        {/* Hero */}
        <section
          style={{
            maxWidth: '1080px',
            margin: '0 auto',
            padding: '56px 20px 36px',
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
              border: '1px solid rgba(16, 185, 129, 0.35)',
              background: 'rgba(16, 185, 129, 0.08)',
              fontSize: '0.78rem',
              color: '#10b981',
              marginBottom: '18px',
              fontWeight: 600,
            }}
          >
            <Sparkles size={14} /> Built for Indian Equity, F&amp;O, MCX &amp; Currency Traders
          </div>

          <h1
            style={{
              fontSize: 'clamp(2.05rem, 4.5vw, 3.45rem)',
              lineHeight: 1.1,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              margin: '0 auto 18px',
              maxWidth: '860px',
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
            TradeDiary Pro combines multi-broker trade logging, Indian brokerage &amp; FY taxation estimates,
            psychology audits, and bank ledger reconciliation in one fast dark terminal.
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
              fontSize: '0.8rem',
              color: 'var(--muted)',
            }}
          >
            <span>✓ 30-Day Pro Trial (No Card)</span>
            <span>✓ Google Sign-In &amp; TOTP 2FA</span>
            <span>✓ FY Tax &amp; Brokerage Engine</span>
            <span>✓ Always-Exportable JSON</span>
          </div>
        </section>

        {/* Interactive Software Tour */}
        <section id="tour" style={{ maxWidth: '1140px', margin: '0 auto', padding: '24px 20px 54px' }}>
          <div style={{ textAlign: 'center', marginBottom: '22px' }}>
            <h2 style={{ fontSize: '1.7rem', fontWeight: 800, margin: '0 0 8px' }}>
              Interactive Software Tour
            </h2>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.94rem' }}>
              Click any module below to preview how TradeDiary Pro works with sample data before you sign up.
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
              border: '1px solid var(--border-color)',
              background: 'var(--surface)',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
            }}
          >
            {/* Window Top Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 16px',
                borderBottom: '1px solid var(--border-color)',
                background: 'rgba(11, 13, 18, 0.85)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ef4444', display: 'inline-block' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }} />
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                <span style={{ marginLeft: '10px', fontSize: '0.76rem', color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                  tradediary-pro / {activeTour.id} (Sample Preview)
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

            {/* Tour Body: Left explanation + Right realistic terminal preview */}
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
                    color: '#10b981',
                  }}
                >
                  Step {activeTourIndex + 1} of {TOUR_TABS.length} • {activeTour.label}
                </span>
                <h3 style={{ margin: '8px 0 10px', fontSize: '1.32rem', fontWeight: 800 }}>{activeTour.title}</h3>
                <p style={{ margin: '0 0 16px', fontSize: '0.92rem', color: 'var(--muted)', lineHeight: 1.6 }}>
                  {activeTour.subtitle}
                </p>
                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 18px', display: 'flex', flexDirection: 'column', gap: '9px' }}>
                  {activeTour.bullets.map((b) => (
                    <li key={b} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.88rem' }}>
                      <Check size={16} style={{ color: '#10b981', marginTop: '2px', flexShrink: 0 }} />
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

              {/* Interactive Mockup Canvas */}
              <div
                style={{
                  borderRadius: '12px',
                  border: '1px solid var(--border-color)',
                  background: '#0b0d12',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                {activeTourTab === 'dashboard' && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                      <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                        <div style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>NET P&amp;L (FY)</div>
                        <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#10b981', fontVariantNumeric: 'tabular-nums' }}>+₹1,42,850</div>
                      </div>
                      <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                        <div style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>WIN RATE</div>
                        <div style={{ fontSize: '1.05rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>61.4%</div>
                      </div>
                      <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                        <div style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>CHARGES</div>
                        <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#f59e0b', fontVariantNumeric: 'tabular-nums' }}>₹18,420</div>
                      </div>
                    </div>
                    <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--muted)', marginBottom: '6px' }}>
                        <span>Sample Equity Curve (All Brokers)</span>
                        <span style={{ color: '#10b981' }}>+18.6% YTD</span>
                      </div>
                      <svg viewBox="0 0 320 90" style={{ width: '100%', height: '90px', display: 'block' }}>
                        <defs>
                          <linearGradient id="tourEqGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <path d="M0 78 L35 68 L70 72 L105 55 L140 58 L175 40 L210 44 L245 25 L280 28 L320 12 L320 90 L0 90 Z" fill="url(#tourEqGrad)" />
                        <path d="M0 78 L35 68 L70 72 L105 55 L140 58 L175 40 L210 44 L245 25 L280 28 L320 12" fill="none" stroke="#10b981" strokeWidth="2.2" />
                      </svg>
                    </div>
                  </>
                )}

                {activeTourTab === 'logs' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.78rem' }}>
                    <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 700 }}>▼ NIFTY Bull Put Spread (2 Legs)</div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>Zerodha • F&amp;O • Charges ₹112</div>
                      </div>
                      <div style={{ fontWeight: 800, color: '#10b981', fontVariantNumeric: 'tabular-nums' }}>+₹8,450</div>
                    </div>
                    <div style={{ paddingLeft: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ padding: '8px 10px', borderRadius: '6px', background: 'rgba(255,255,255,0.03)', display: 'flex', justifyContent: 'space-between' }}>
                        <span>SELL NIFTY 24200 PE • 150 Qty</span>
                        <span style={{ color: '#10b981', fontVariantNumeric: 'tabular-nums' }}>+₹11,200</span>
                      </div>
                      <div style={{ padding: '8px 10px', borderRadius: '6px', background: 'rgba(255,255,255,0.03)', display: 'flex', justifyContent: 'space-between' }}>
                        <span>BUY NIFTY 24000 PE • 150 Qty</span>
                        <span style={{ color: '#ef4444', fontVariantNumeric: 'tabular-nums' }}>-₹2,750</span>
                      </div>
                    </div>
                  </div>
                )}

                {activeTourTab === 'taxation' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.78rem' }}>
                    {[
                      { label: 'F&O Non-Speculative Turnover', val: '₹14,82,400', note: 'Under ₹10 Cr Audit Limit' },
                      { label: 'STCG u/s 111A (Post 23 Jul 2024)', val: '20% • ₹18,500', note: 'Source Verified' },
                      { label: 'LTCG u/s 112A (₹1.25L Exempt)', val: '12.5% • ₹4,200', note: 'Source Verified' },
                      { label: 'Advance Tax Due (15 Dec = 75%)', val: '₹17,025', note: 'Estimate — Verify with CA' },
                    ].map((row) => (
                      <div key={row.label} style={{ padding: '9px 10px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <div>
                          <div style={{ fontWeight: 600 }}>{row.label}</div>
                          <div style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>{row.note}</div>
                        </div>
                        <div style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#38bdf8' }}>{row.val}</div>
                      </div>
                    ))}
                  </div>
                )}

                {activeTourTab === 'psychology' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.78rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)' }}>
                      <span>Total Loss from Emotional Trades</span>
                      <strong style={{ color: '#ef4444', fontVariantNumeric: 'tabular-nums' }}>-₹24,600</strong>
                    </div>
                    {[
                      { name: 'Calm & Planned', pnl: '+₹1,67,450', width: '84%', color: '#10b981' },
                      { name: 'FOMO Entry', pnl: '-₹14,200', width: '48%', color: '#ef4444' },
                      { name: 'Overtrading', pnl: '-₹10,400', width: '36%', color: '#f59e0b' },
                    ].map((m) => (
                      <div key={m.name}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <span>{m.name}</span>
                          <span style={{ color: m.color, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{m.pnl}</span>
                        </div>
                        <div style={{ height: '6px', borderRadius: '999px', background: 'rgba(255,255,255,0.06)' }}>
                          <div style={{ width: m.width, height: '100%', borderRadius: '999px', background: m.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeTourTab === 'ledger' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.78rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)' }}>
                        <div style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>DEPLOYED CAPITAL</div>
                        <div style={{ fontSize: '1.02rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>₹5,00,000</div>
                      </div>
                      <div style={{ padding: '10px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)' }}>
                        <div style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>TOTAL WEALTH</div>
                        <div style={{ fontSize: '1.02rem', fontWeight: 800, color: '#10b981', fontVariantNumeric: 'tabular-nums' }}>₹6,42,850</div>
                      </div>
                    </div>
                    <div style={{ padding: '9px 10px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', display: 'flex', justifyContent: 'space-between' }}>
                      <span>NIFTYBEES ETF (Manual Price)</span>
                      <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>₹1,25,400</span>
                    </div>
                    <div style={{ padding: '9px 10px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', display: 'flex', justifyContent: 'space-between' }}>
                      <span>SGB Gold Bond (Manual Price)</span>
                      <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>₹78,900</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Supported Brokers Strip */}
        <section style={{ maxWidth: '1120px', margin: '0 auto', padding: '10px 20px 44px' }}>
          <div
            className="glass-card"
            style={{
              padding: '18px 22px',
              borderRadius: '14px',
              border: '1px solid var(--border-color)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '14px',
            }}
          >
            <div style={{ fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--muted)' }}>
              Built for Multi-Broker Indian Traders
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '14px 24px', alignItems: 'center' }}>
              {SUPPORTED_BROKERS.map((broker) => (
                <div key={broker} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem', fontWeight: 600 }}>
                  <img
                    src={BROKER_LOGOS[broker]}
                    alt={broker}
                    style={{ width: '22px', height: '22px', borderRadius: '5px', objectFit: 'contain' }}
                  />
                  <span>{broker}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3-Step How It Works */}
        <section style={{ maxWidth: '1120px', margin: '0 auto', padding: '16px 20px 52px' }}>
          <h2 style={{ textAlign: 'center', fontSize: '1.65rem', fontWeight: 800, marginBottom: '24px' }}>
            How TradeDiary Pro Works in 3 Simple Steps
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="glass-card"
                style={{ padding: '22px', borderRadius: '14px', border: '1px solid var(--border-color)' }}
              >
                <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#10b981', fontFamily: 'var(--font-mono)', marginBottom: '8px' }}>
                  STEP {item.step}
                </div>
                <h3 style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 700 }}>{item.title}</h3>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.6 }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" style={{ maxWidth: '1120px', margin: '0 auto', padding: '16px 20px 52px' }}>
          <h2 style={{ textAlign: 'center', fontSize: '1.65rem', fontWeight: 800, marginBottom: '26px' }}>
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
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ color: '#10b981', marginBottom: '10px' }}>{f.icon}</div>
                <h3 style={{ fontSize: '1.02rem', fontWeight: 700, margin: '0 0 8px' }}>{f.title}</h3>
                <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.55, color: 'var(--muted)' }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" style={{ maxWidth: '940px', margin: '0 auto', padding: '24px 20px 56px' }}>
          <div style={{ textAlign: 'center', marginBottom: '24px' }}>
            <h2 style={{ fontSize: '1.7rem', fontWeight: 800, margin: '0 0 10px' }}>Simple, Transparent Pricing</h2>
            <p style={{ color: 'var(--muted)', margin: '0 0 18px', fontSize: '0.95rem' }}>
              Start with a 1-month (30-day) Pro trial. Switch or cancel anytime.
            </p>
            <div
              style={{
                display: 'inline-flex',
                padding: '4px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'var(--surface)',
                gap: '4px',
              }}
            >
              <button
                type="button"
                className={billingCycle === 'monthly' ? 'btn btn-primary' : 'btn btn-secondary'}
                onClick={() => setBillingCycle('monthly')}
                style={{ padding: '6px 14px', fontSize: '0.85rem' }}
              >
                Monthly
              </button>
              <button
                type="button"
                className={billingCycle === 'yearly' ? 'btn btn-primary' : 'btn btn-secondary'}
                onClick={() => setBillingCycle('yearly')}
                style={{ padding: '6px 14px', fontSize: '0.85rem' }}
              >
                Yearly (Save 2 Months)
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
                border: '1px solid var(--border-color)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: '1.2rem' }}>{SAAS_PLANS.free.name}</h3>
                <div style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '16px', fontVariantNumeric: 'tabular-nums' }}>
                  ₹0 <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--muted)' }}>/ forever</span>
                </div>
                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {SAAS_PLANS.free.features.map((item) => (
                    <li key={item} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
                      <Check size={16} style={{ color: '#10b981', flexShrink: 0 }} />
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
                border: '1.5px solid #10b981',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <h3 style={{ margin: 0, fontSize: '1.2rem' }}>{SAAS_PLANS.pro.name}</h3>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      padding: '3px 9px',
                      borderRadius: '999px',
                      background: 'rgba(16, 185, 129, 0.14)',
                      color: '#10b981',
                    }}
                  >
                    1-Month Free Trial
                  </span>
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '16px', fontVariantNumeric: 'tabular-nums' }}>
                  ₹{billingCycle === 'monthly' ? SAAS_PLANS.pro.monthlyInr : SAAS_PLANS.pro.yearlyInr.toLocaleString('en-IN')}{' '}
                  <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--muted)' }}>
                    / {billingCycle === 'monthly' ? 'month' : 'year'}
                  </span>
                </div>
                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {SAAS_PLANS.pro.features.map((item) => (
                    <li key={item} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
                      <Check size={16} style={{ color: '#10b981', flexShrink: 0 }} />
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

        {/* FAQ */}
        <section style={{ maxWidth: '800px', margin: '0 auto', padding: '16px 20px 52px' }}>
          <h2 style={{ textAlign: 'center', fontSize: '1.45rem', fontWeight: 800, marginBottom: '20px' }}>
            Frequently Asked Questions
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="glass-card"
                  style={{ borderRadius: '12px', border: '1px solid var(--border-color)', overflow: 'hidden' }}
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
        <section style={{ maxWidth: '960px', margin: '0 auto', padding: '0 20px 60px' }}>
          <div
            className="glass-card"
            style={{
              padding: '32px 24px',
              borderRadius: '18px',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(15, 23, 42, 0.6))',
              textAlign: 'center',
            }}
          >
            <h2 style={{ margin: '0 0 10px', fontSize: '1.55rem', fontWeight: 800 }}>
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
      </main>

      {/* Footer */}
      <footer
        style={{
          borderTop: '1px solid var(--border-color)',
          padding: '24px 20px',
          background: 'rgba(11, 13, 18, 0.9)',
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
            {(['privacy', 'terms', 'refund', 'contact', 'disclaimer'] as LegalDocType[]).map((doc) => (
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

      <LegalPages
        activeDoc={activeLegalDoc}
        onClose={() => setActiveLegalDoc(null)}
        onSelectDoc={(doc) => setActiveLegalDoc(doc)}
      />
    </div>
  );
}
