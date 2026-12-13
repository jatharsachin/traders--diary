import { Check, Sparkles, ShieldCheck } from 'lucide-react';
import { computePlanPricing, SAAS_PLANS } from '../../utils/subscriptionEntitlements';
import { priceFor, type Quote } from '../../utils/priceQuote';
import { ComparisonTable } from './ComparisonTable';

interface PricingSectionProps {
  onGetStarted: () => void;
  quote: Quote | null;
  currentUserStatus?: {
    isAuthenticated?: boolean;
    label?: string;
  } | null;
}

export function PricingSection({ onGetStarted, quote, currentUserStatus }: PricingSectionProps) {
  const pricing = computePlanPricing({
    quarterlyPriceInr: quote?.proQuarterlyInr,
    quarterlyMonths: quote?.quarterlyMonths,
    yearlyMonths: quote?.yearlyMonths,
    freeMonthsWithYearly: quote?.yearlyFreeMonths,
    autoCalculateYearly: quote?.autoCalculateYearly,
    manualYearlyOverrideInr: quote?.yearlyManualOverrideInr,
  });

  const qtrEffective = priceFor(pricing.quarterlyPriceInr, quote?.coupon ?? null);
  const yrEffective = priceFor(pricing.yearlyPriceInr, quote?.coupon ?? null);
  const trialDays = quote?.trialDays || 30;
  const isAuthed = Boolean(currentUserStatus?.isAuthenticated);

  return (
    <section id="pricing" className="lp-section">
      <div className="lp-container">
        <div className="lp-section-head">
          <div className="lp-eyebrow">SIMPLE TRANSPARENT PRICING</div>
          <h2 className="lp-h2">{trialDays} Days Free Trial. Full Access. No Auto-Debit.</h2>
          <p className="lp-sub">
            Start with full access to every premium feature for {trialDays} days. No credit card required, no automatic debit.
            {quote?.coupon
              ? ` Coupon ${quote.coupon.code} (${quote.coupon.discountType === 'percent' ? `${quote.coupon.discountValue}% off` : `₹${quote.coupon.discountValue} off`}) is active.`
              : ''}
          </p>
        </div>

        <div className="lp-pricing-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))' }}>
          {/* Card 1: Free Trial */}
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
              No Credit Card Required • No Automatic Debit • Read-Only Mode after expiry (data never deleted)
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
              <div className="lp-btn lp-btn-secondary" style={{ width: '100%', cursor: 'default' }}>
                <ShieldCheck size={15} />
                <span>{currentUserStatus?.label || 'Active Account'}</span>
              </div>
            ) : (
              <button type="button" className="lp-btn lp-btn-secondary" onClick={onGetStarted} style={{ width: '100%' }}>
                Start {trialDays}-Day Free Trial
              </button>
            )}
          </div>

          {/* Card 2: Quarterly Pro */}
          <div className="lp-price-card">
            <div>
              <div className="lp-price-name">{SAAS_PLANS.quarterly.name}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
                <div className="lp-price-amount lp-mono">₹{qtrEffective.toLocaleString('en-IN')}</div>
                {qtrEffective !== pricing.quarterlyPriceInr && (
                  <span className="lp-mono" style={{ textDecoration: 'line-through', color: 'var(--lp-text-3)', fontSize: '0.9rem' }}>
                    ₹{pricing.quarterlyPriceInr.toLocaleString('en-IN')}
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
              <button type="button" className="lp-btn lp-btn-secondary" onClick={onGetStarted} style={{ width: '100%' }}>
                Manage / Renew Quarterly Pro
              </button>
            ) : (
              <button type="button" className="lp-btn lp-btn-secondary" onClick={onGetStarted} style={{ width: '100%' }}>
                Get Quarterly Pro
              </button>
            )}
          </div>

          {/* Card 3: Yearly Pro */}
          <div className="lp-price-card pro">
            <div className="lp-price-badge">
              <Sparkles size={12} />
              <span>
                BEST VALUE – {pricing.freeMonthsWithYearly} MONTH{pricing.freeMonthsWithYearly === 1 ? '' : 'S'} FREE
              </span>
            </div>

            <div>
              <div className="lp-price-name">{SAAS_PLANS.yearly.name}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' }}>
                <div className="lp-price-amount lp-mono">₹{yrEffective.toLocaleString('en-IN')}</div>
                <span className="lp-mono" style={{ textDecoration: 'line-through', color: 'var(--lp-text-3)', fontSize: '0.92rem' }}>
                  ₹{pricing.regularAnnualEquivalentInr.toLocaleString('en-IN')}
                </span>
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
              <button type="button" className="lp-btn lp-btn-primary" onClick={onGetStarted} style={{ width: '100%' }}>
                Upgrade / Renew Yearly Pro
              </button>
            ) : (
              <button type="button" className="lp-btn lp-btn-primary" onClick={onGetStarted} style={{ width: '100%' }}>
                Get Yearly Pro
              </button>
            )}
          </div>
        </div>

        <ComparisonTable quote={quote} />
      </div>
    </section>
  );
}
