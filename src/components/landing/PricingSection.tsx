import { useState } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import { priceFor, type Quote } from '../../utils/priceQuote';
import { ComparisonTable } from './ComparisonTable';

interface PricingSectionProps {
  quote:Quote|null;
  onGetStarted: (mode?: 'signin' | 'signup') => void;
}

export function PricingSection({ onGetStarted, quote }: PricingSectionProps) {
  const [cycle, setCycle] = useState<'quarterly' | 'yearly'>('quarterly');
  const [showOffer, setCouponApplied] = useState(true);
  const [copied, setCopied] = useState(false);

  if (!quote) return <section id="pricing" className="tdp-container"><h2>Plans</h2>
    <p>Live pricing is unavailable. Please refresh before purchasing.</p>
    <button className="btn btn-primary" onClick={()=>onGetStarted('signup')}>Start free</button></section>;
  const couponApplied = !!quote.coupon && showOffer;
  const originalQuarterly = quote.proQuarterlyInr;
  const originalYearly = quote.proYearlyInr;
  const discountedQuarterly = priceFor(originalQuarterly,quote.coupon);
  const discountedYearly = priceFor(originalYearly,quote.coupon);

  const displayPrice = cycle === 'quarterly'
    ? (couponApplied ? discountedQuarterly : originalQuarterly)
    : (couponApplied ? discountedYearly : originalYearly);

  const originalPrice = cycle === 'quarterly' ? originalQuarterly : originalYearly;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText('LAUNCH20');
    } catch {
      // ignore
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section id="pricing" className="tdp-container" style={{ maxWidth: '980px', paddingBottom: '60px' }}>
      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <div className="tdp-eyebrow" style={{ marginBottom: '10px' }}>TRANSPARENT PRICING</div>
        <h2 className="tdp-h2" style={{ marginBottom: '12px' }}>{quote.trialDays} Days of Pro Free. Zero Card Trap.</h2>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 14px',
            borderRadius: '999px',
            background: 'var(--profit-bg)',
            border: '1px solid var(--profit-border)',
            color: 'var(--profit)',
            fontSize: '0.8rem',
            fontWeight: 700,
            marginBottom: '18px',
          }}
        >
          <Sparkles size={14} /> {quote.trialDays}-Day Free Pro Trial • Full Pro Access • No Credit Card Required
        </div>

        {/* Billing Cycle + Coupon Controls */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'inline-flex', padding: '4px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--surface)', gap: '4px' }}>
            <button
              type="button"
              onClick={() => setCycle('quarterly')}
              className={cycle === 'quarterly' ? 'btn btn-primary' : 'btn btn-secondary'}
              style={{ padding: '6px 14px', fontSize: '0.84rem', border: 'none' }}
            >
              Quarterly
            </button>
            <button
              type="button"
              onClick={() => setCycle('yearly')}
              className={cycle === 'yearly' ? 'btn btn-primary' : 'btn btn-secondary'}
              style={{ padding: '6px 14px', fontSize: '0.84rem', border: 'none' }}
            >
              Yearly (Best Value)
            </button>
          </div>

          {quote.coupon && <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setCouponApplied((v) => !v)}
              className={couponApplied ? 'btn btn-primary' : 'btn btn-secondary'}
              style={{ padding: '6px 12px', fontSize: '0.82rem' }}
            >
              {couponApplied ? '✓ LAUNCH20 price' : 'Preview LAUNCH20'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleCopy} style={{ padding: '6px 9px', fontSize: '0.78rem' }} title="Copy LAUNCH20">
              {copied ? <Check size={13} color="var(--profit)" /> : <Copy size={13} />}
            </button>
          </div>}
        </div>
      </div>

      {/* 2 Pricing Cards */}
      <div className="tdp-two-col">
        {/* Free */}
        <div className="tdp-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: '1.2rem', color: 'var(--text)' }}>Free Plan</h3>
            <div className="tdp-mono" style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '16px', color: 'var(--text)' }}>
              ₹0 <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--muted)' }}>/ forever</span>
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 22px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.9rem' }}>
              {[
                `Up to ${quote.freeMaxMonthlyTrades} trades / month`,
                `${quote.freeMaxBrokerAccounts} trading account(s)`,
                'Manual Quick Entry & Full Trade Form',
                'Core P&L Dashboard & JSON Export',
              ].map((item) => (
                <li key={item} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text)' }}>
                  <Check size={16} color="var(--profit)" style={{ flexShrink: 0 }} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => onGetStarted('signup')} style={{ width: '100%', padding: '11px' }}>
            Start Free Account
          </button>
        </div>

        {/* Pro */}
        <div className="tdp-card" style={{ padding: '24px', border: '1.5px solid var(--profit)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--text)' }}>Pro Plan</h3>
              <span style={{ fontSize: '0.74rem', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: 'var(--profit-bg)', color: 'var(--profit)' }}>
                {quote.trialDays}-Day Free Trial
              </span>
            </div>

            <div className="tdp-mono" style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '16px', color: 'var(--text)', display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' }}>
              {couponApplied && (
                <span style={{ fontSize: '1.15rem', color: 'var(--muted)', textDecoration: 'line-through', fontWeight: 600 }}>
                  ₹{originalPrice.toLocaleString('en-IN')}
                </span>
              )}
              <span>₹{displayPrice.toLocaleString('en-IN')}</span>
              <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--muted)' }}>
                / {cycle === 'quarterly' ? '3 months' : 'year'}
              </span>
            </div>

            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 22px', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.9rem' }}>
              {[
                'Unlimited trades & unlimited trading accounts',
                'Full Analytics, Indian Taxation & Charges',
                'Trading Psychology & Mistake Leakage Audit',
                'Capital & Account Ledger',
              ].map((item) => (
                <li key={item} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text)' }}>
                  <Check size={16} color="var(--profit)" style={{ flexShrink: 0 }} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <button type="button" className="btn btn-primary" onClick={() => onGetStarted('signup')} style={{ width: '100%', padding: '11px' }}>
              Start {quote.trialDays}-Day Free Pro Trial
            </button>
            <div style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--muted)', marginTop: '6px' }}>
              No card required • Graceful downgrade to ₹0 Free plan
            </div>
          </div>
        </div>
      </div>

      <ComparisonTable quote={quote} />
    </section>
  );
}
