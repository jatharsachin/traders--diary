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
  Sparkles,
} from 'lucide-react';
import logoImg from '../assets/tradediary_logo.webp';
import { SAAS_PLANS } from '../utils/subscriptionEntitlements';
import { LegalPages, type LegalDocType } from './LegalPages';

interface LandingPageProps {
  onGetStarted: (mode?: 'signin' | 'signup') => void;
}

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
    q: 'Which Indian brokers and segments are supported?',
    a: 'You can log or import trades from Zerodha, Dhan, Upstox, Fyers, Angel One, Groww, Kotak Neo, and custom brokers across Equity, F&O, MCX, and Currency.',
  },
];

export function LandingPage({ onGetStarted }: LandingPageProps) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocType | null>(null);

  return (
    <div
      style={{
        minHeight: '100dvh',
        background: 'var(--bg-primary)',
        color: 'var(--text-primary)',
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
          backdropFilter: 'blur(12px)',
          background: 'rgba(11, 13, 18, 0.85)',
          borderBottom: '1px solid var(--border-color)',
        }}
      >
        <div
          style={{
            maxWidth: '1160px',
            margin: '0 auto',
            padding: '12px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img src={logoImg} alt="TradeDiary Pro" style={{ width: '34px', height: '34px', borderRadius: '8px' }} />
            <span style={{ fontWeight: 800, fontSize: '1.1rem', letterSpacing: '-0.02em' }}>TradeDiary Pro</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <a href="#features" style={{ color: 'var(--text-muted)', textDecoration: 'none', fontSize: '0.9rem' }}>
              Features
            </a>
            <a href="#pricing" style={{ color: 'var(--text-muted)', textDecoration: 'none', fontSize: '0.9rem', marginRight: '6px' }}>
              Pricing
            </a>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onGetStarted('signin')}
              style={{ padding: '7px 14px', fontSize: '0.88rem' }}
            >
              Sign In
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => onGetStarted('signup')}
              style={{ padding: '7px 14px', fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              Start 1-Month Trial <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main style={{ flex: 1 }}>
        <section
          style={{
            maxWidth: '1080px',
            margin: '0 auto',
            padding: '64px 20px 44px',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '5px 12px',
              borderRadius: '999px',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-secondary)',
              fontSize: '0.8rem',
              color: 'var(--accent-primary)',
              marginBottom: '18px',
              fontWeight: 600,
            }}
          >
            <Sparkles size={14} /> Built for Indian Equity, F&amp;O, MCX &amp; Currency Traders
          </div>
          <h1
            style={{
              fontSize: 'clamp(2rem, 4.4vw, 3.3rem)',
              lineHeight: 1.12,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              margin: '0 auto 16px',
              maxWidth: '820px',
            }}
          >
            Turn Every Trade Into Clear Data, Discipline &amp; Tax-Ready Clarity
          </h1>
          <p
            style={{
              fontSize: '1.06rem',
              lineHeight: 1.6,
              color: 'var(--text-muted)',
              maxWidth: '680px',
              margin: '0 auto 28px',
            }}
          >
            TradeDiary Pro combines multi-broker trade logging, Indian brokerage &amp; FY taxation estimates,
            psychology tracking, and bank ledger reconciliation in one fast dark terminal.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => onGetStarted('signup')}
              style={{ padding: '12px 22px', fontSize: '0.98rem', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
            >
              Start 1-Month Free Trial <ArrowRight size={17} />
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onGetStarted('signin')}
              style={{ padding: '12px 22px', fontSize: '0.98rem' }}
            >
              Sign In to Existing Account
            </button>
          </div>
          <p style={{ marginTop: '12px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            30-Day Pro Trial • Google Sign-In &amp; 2FA Protected • Export your data anytime
          </p>
        </section>

        {/* Features */}
        <section id="features" style={{ maxWidth: '1120px', margin: '0 auto', padding: '32px 20px 48px' }}>
          <h2 style={{ textAlign: 'center', fontSize: '1.65rem', fontWeight: 700, marginBottom: '26px' }}>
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
                  background: 'var(--bg-card)',
                }}
              >
                <div style={{ color: 'var(--accent-primary)', marginBottom: '10px' }}>{f.icon}</div>
                <h3 style={{ fontSize: '1.02rem', fontWeight: 700, margin: '0 0 8px' }}>{f.title}</h3>
                <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.55, color: 'var(--text-muted)' }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" style={{ maxWidth: '940px', margin: '0 auto', padding: '32px 20px 56px' }}>
          <div style={{ textAlign: 'center', marginBottom: '24px' }}>
            <h2 style={{ fontSize: '1.7rem', fontWeight: 700, margin: '0 0 10px' }}>Simple, Transparent Pricing</h2>
            <p style={{ color: 'var(--text-muted)', margin: '0 0 18px', fontSize: '0.95rem' }}>
              Start with a 1-month (30-day) Pro trial. Switch or cancel anytime.
            </p>
            <div
              style={{
                display: 'inline-flex',
                padding: '4px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-secondary)',
                gap: '4px',
              }}
            >
              <button
                type="button"
                className={billingCycle === 'monthly' ? 'btn-primary' : 'btn-secondary'}
                onClick={() => setBillingCycle('monthly')}
                style={{ padding: '6px 14px', fontSize: '0.85rem' }}
              >
                Monthly
              </button>
              <button
                type="button"
                className={billingCycle === 'yearly' ? 'btn-primary' : 'btn-secondary'}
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
                background: 'var(--bg-card)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: '1.2rem' }}>{SAAS_PLANS.free.name}</h3>
                <div style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '16px', fontVariantNumeric: 'tabular-nums' }}>
                  ₹0 <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-muted)' }}>/ forever</span>
                </div>
                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {SAAS_PLANS.free.features.map((item) => (
                    <li key={item} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
                      <Check size={16} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button type="button" className="btn-secondary" onClick={() => onGetStarted('signup')} style={{ width: '100%', padding: '10px' }}>
                Get Started Free
              </button>
            </div>

            {/* Pro */}
            <div
              className="glass-card"
              style={{
                padding: '24px',
                borderRadius: '16px',
                border: '1.5px solid var(--accent-primary)',
                background: 'var(--bg-card)',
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
                      color: 'var(--accent-primary)',
                    }}
                  >
                    1-Month Free Trial
                  </span>
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '16px', fontVariantNumeric: 'tabular-nums' }}>
                  ₹{billingCycle === 'monthly' ? SAAS_PLANS.pro.monthlyInr : SAAS_PLANS.pro.yearlyInr.toLocaleString('en-IN')}{' '}
                  <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                    / {billingCycle === 'monthly' ? 'month' : 'year'}
                  </span>
                </div>
                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {SAAS_PLANS.pro.features.map((item) => (
                    <li key={item} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
                      <Check size={16} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button type="button" className="btn-primary" onClick={() => onGetStarted('signup')} style={{ width: '100%', padding: '10px' }}>
                Start 1-Month Pro Trial
              </button>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section style={{ maxWidth: '800px', margin: '0 auto', padding: '16px 20px 64px' }}>
          <h2 style={{ textAlign: 'center', fontSize: '1.45rem', fontWeight: 700, marginBottom: '20px' }}>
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
                      color: 'var(--text-primary)',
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
                    <div style={{ padding: '0 18px 14px', fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        style={{
          borderTop: '1px solid var(--border-color)',
          padding: '24px 20px',
          background: 'var(--bg-secondary)',
        }}
      >
        <div
          style={{
            maxWidth: '1120px',
            margin: '0 auto',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '14px',
            fontSize: '0.84rem',
            color: 'var(--text-muted)',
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
                  color: 'var(--text-muted)',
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
                  ? 'Contact'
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
