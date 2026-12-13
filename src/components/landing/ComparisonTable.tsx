import { computePlanPricing } from '../../utils/subscriptionEntitlements';
import type { Quote } from '../../utils/priceQuote';

export function ComparisonTable({ quote }: { quote: Quote | null }) {
  const pricing = computePlanPricing({
    quarterlyPriceInr: quote?.proQuarterlyInr,
    quarterlyMonths: quote?.quarterlyMonths,
    yearlyMonths: quote?.yearlyMonths,
    freeMonthsWithYearly: quote?.yearlyFreeMonths,
    autoCalculateYearly: quote?.autoCalculateYearly,
    manualYearlyOverrideInr: quote?.yearlyManualOverrideInr,
  });
  const trialDays = quote?.trialDays || 30;

  const rows: Array<{ feature: string; trial: string; quarterly: string; yearly: string }> = [
    {
      feature: 'Price & Validity',
      trial: `₹0 / ${trialDays} Days`,
      quarterly: `₹${pricing.quarterlyPriceInr.toLocaleString('en-IN')} / ${pricing.quarterlyMonths} Months`,
      yearly: `₹${pricing.yearlyPriceInr.toLocaleString('en-IN')} / ${pricing.yearlyMonths} Months`,
    },
    {
      feature: 'Effective Monthly Cost',
      trial: '₹0 (Trial)',
      quarterly: `₹${pricing.effectiveQuarterlyMonthlyInr.toLocaleString('en-IN')}/mo`,
      yearly: `₹${pricing.effectiveYearlyMonthlyInr.toLocaleString('en-IN')}/mo`,
    },
    {
      feature: 'Annual Savings',
      trial: '—',
      quarterly: 'Standard Rate',
      yearly: `Save ₹${pricing.yearlySavingsInr.toLocaleString('en-IN')} (${pricing.freeMonthsWithYearly} Months FREE)`,
    },
    {
      feature: 'Trade Entries & Accounts',
      trial: 'Unlimited',
      quarterly: 'Unlimited',
      yearly: 'Unlimited',
    },
    {
      feature: 'Analytics, Taxation & A4 PDF Reports',
      trial: 'Full Access',
      quarterly: 'Full Access',
      yearly: 'Full Access',
    },
    {
      feature: 'Payment & Renewal',
      trial: 'No Card • No Auto-Debit',
      quarterly: 'Manual Renewal',
      yearly: 'Manual Renewal',
    },
    {
      feature: 'After Expiry',
      trial: 'Read-Only Mode (Data Always Safe & Exportable)',
      quarterly: 'Read-Only Mode (Data Always Safe & Exportable)',
      yearly: 'Read-Only Mode (Data Always Safe & Exportable)',
    },
  ];

  return (
    <div className="lp-table-wrap">
      <table className="lp-table">
        <thead>
          <tr>
            <th>Capability</th>
            <th>Free Trial (₹0)</th>
            <th>Quarterly Pro (₹{pricing.quarterlyPriceInr.toLocaleString('en-IN')})</th>
            <th>Yearly Pro (₹{pricing.yearlyPriceInr.toLocaleString('en-IN')})</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.feature}>
              <td>{r.feature}</td>
              <td className="lp-mono">{r.trial}</td>
              <td className="lp-mono">{r.quarterly}</td>
              <td className="lp-mono" style={{ color: 'var(--lp-accent-text)', fontWeight: 700 }}>{r.yearly}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
