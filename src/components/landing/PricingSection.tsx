import { Check, Sparkles, ShieldCheck } from 'lucide-react';
import { SAAS_PLANS } from '../../utils/subscriptionEntitlements';
import { quotedPricing, type Quote } from '../../utils/priceQuote';
import { ComparisonTable } from './ComparisonTable';

interface PricingSectionProps {
  onGetStarted: (mode: "signup") => void;
  quote: Quote | null;
  currentUserStatus?: {
    isAuthenticated?: boolean;
    label?: string;
  } | null;
}

const FALLBACK_PUBLIC_QUOTE: Quote = {
  proQuarterlyInr: 499,
  proYearlyInr: 1599,
  quarterlyMonths: 3,
  yearlyMonths: 12,
  yearlyFreeMonths: 0,
  autoCalculateYearly: false,
  yearlyManualOverrideInr: 1599,
  trialDays: 30,
  trialEnabled: true,
  paymentGatewayEnabled: false,
  freeMaxMonthlyTrades: 0,
  freeMaxBrokerAccounts: 0,
  coupon: null,
};

export function PricingSection({ onGetStarted, quote, currentUserStatus }: PricingSectionProps) {
  const effectiveQuote = quote ?? FALLBACK_PUBLIC_QUOTE;
  const pricing = quotedPricing(effectiveQuote);
  const qtrEffective = pricing.quarterlyPriceInr;
  const yrEffective = pricing.yearlyPriceInr;
  const trial = effectiveQuote.trialEnabled !== false;
  const trialDays = effectiveQuote.trialDays || 30;
  const isAuthed = Boolean(currentUserStatus?.isAuthenticated);

  return (
    <section id="pricing" className="lp-section">
      <div className="tdp-container">
        <div className="lp-section-head">
          <div className="tdp-eyebrow">SIMPLE TRANSPARENT PRICING</div>
          <h2 className="tdp-h2">{trial ? 'Try Pro for ' + trialDays + ' days' : 'Choose your Pro plan'}</h2>
          <p className="lp-sub">
            {!quote && 'Indicative prices. Live pricing is unavailable. '}Manual renewal with no automatic debit.
            {quote?.coupon
              ? ` Coupon ${quote.coupon.code} (${quote.coupon.discountType === 'percent' ? `${quote.coupon.discountValue}% off` : `₹${quote.coupon.discountValue} off`}) is active.`
              : ''}
          </p>
        </div>

        <div className="lp-pricing-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(270px, 100%), 1fr))' }}>
          {trial && (
          <div className="lp-price-card">
            <div>
              <div className="lp-price-name">{SAAS_PLANS.trial.name}</div>
              <div className="lp-price-amount lp-mono">₹0</div>
              <div className="lp-price-period">{trialDays} Days • Full Premium Access</div>
            </div>

            <div
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                background: 'var(--lp-bg-subtle)',
                border: '1px solid var(--lp-border)',
                fontSize: '0.8rem',
                color: 'var(--lp-text-2)',
              }}
            >
              No Credit Card Required • No Automatic Debit • View and export records after expiry
            </div>

            <ul className="lp-price-list">
              {SAAS_PLANS.trial.features.map((item) => (
                <li key={item}>
                  <Check size={15} className="lp-check-icon" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {isAuthed ? (
              <div className="btn btn-secondary" style={{ width: '100%', cursor: 'default' }}>
                <ShieldCheck size={15} />
                <span>{currentUserStatus?.label || 'Active Account'}</span>
              </div>
            ) : (
              <button type="button" className="btn btn-secondary" onClick={() => onGetStarted('signup')} style={{ width: '100%' }}>
                Start {trialDays}-Day Free Trial
              </button>
            )}
          </div>)}

          {/* Card 2: Quarterly Pro */}
          <div className="lp-price-card">
            <div>
              <div className="lp-price-name">{SAAS_PLANS.quarterly.name}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
                <div className="lp-price-amount lp-mono">₹{qtrEffective.toLocaleString('en-IN')}</div>
                {qtrEffective !== effectiveQuote.proQuarterlyInr && (
                  <span className="lp-mono" style={{ textDecoration: 'line-through', color: 'var(--lp-text-3)', fontSize: '0.9rem' }}>
                    ₹{effectiveQuote.proQuarterlyInr.toLocaleString('en-IN')}
                  </span>
                )}
              </div>
              <div className="lp-price-period">
                {pricing.quarterlyMonths} Calendar Months • Effective ₹{pricing.effectiveQuarterlyMonthlyInr.toLocaleString('en-IN')}/mo
              </div>
            </div>

            <ul className="lp-price-list">
              {SAAS_PLANS.quarterly.features.map((item) => (
                <li key={item}>
                  <Check size={15} className="lp-check-icon" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {isAuthed ? (
              <button type="button" className="btn btn-secondary" onClick={() => onGetStarted('signup')} style={{ width: '100%' }}>
                Manage / Renew Quarterly Pro
              </button>
            ) : (
              <button type="button" className="btn btn-secondary" onClick={() => onGetStarted('signup')} style={{ width: '100%' }}>
                Get Quarterly Pro
              </button>
            )}
          </div>

          {/* Card 3: Yearly Pro */}
          <div className="lp-price-card pro">
            <div className="lp-price-badge">
              <Sparkles size={12} />
              <span>
                {pricing.yearlySavingsInr > 0 ? `BEST VALUE – SAVE ${pricing.yearlySavingsPercent}%` : 'YEARLY PRO'}
              </span>
            </div>

            <div>
              <div className="lp-price-name">{SAAS_PLANS.yearly.name}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' }}>
                <div className="lp-price-amount lp-mono">₹{yrEffective.toLocaleString('en-IN')}</div>
                {pricing.yearlySavingsInr > 0 && (<span className="lp-mono" style={{ textDecoration: 'line-through', color: 'var(--lp-text-3)', fontSize: '0.92rem' }}>
                  ₹{pricing.regularAnnualEquivalentInr.toLocaleString('en-IN')}
                </span>)}
              </div>
              <div className="lp-price-period">
                {pricing.yearlyMonths} Calendar Months • Effective ₹{pricing.effectiveYearlyMonthlyInr.toLocaleString('en-IN')}/mo
              </div>
              {pricing.yearlySavingsInr > 0 && (
                <div style={{ marginTop: '6px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--lp-profit)' }}>
                  Save ₹{pricing.yearlySavingsInr.toLocaleString('en-IN')} Annually ({pricing.yearlySavingsPercent}% off)
                </div>
              )}
            </div>

            <ul className="lp-price-list">
              {SAAS_PLANS.yearly.features.map((item) => (
                <li key={item}>
                  <Check size={15} className="lp-check-icon" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            {isAuthed ? (
              <button type="button" className="btn btn-primary" onClick={() => onGetStarted('signup')} style={{ width: '100%' }}>
                Upgrade / Renew Yearly Pro
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => onGetStarted('signup')} style={{ width: '100%' }}>
                Get Yearly Pro
              </button>
            )}
          </div>
        </div>

        {trial && <ComparisonTable quote={quote} />}
      </div>
    </section>
  );
}
