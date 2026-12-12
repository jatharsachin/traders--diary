import type { Quote } from '../../utils/priceQuote';
import { Check, Minus } from 'lucide-react';

export function ComparisonTable({quote}:{quote:Quote}) {
const MATRIX_ROWS: Array<{ feature: string; free: string | boolean; pro: string | boolean }> = [
  { feature: 'Trade Limits', free: `${quote.freeMaxMonthlyTrades} trades / month`, pro: 'Unlimited trades' },
  { feature: 'Trading Accounts', free: `${quote.freeMaxBrokerAccounts} account(s)`, pro: 'Unlimited Accounts' },
  { feature: 'Entry Modes (Quick Entry & Full Form)', free: true, pro: true },
  { feature: 'Dashboard Analytics & Equity Curve', free: 'Full Expectancy & Breakdowns', pro: 'Full Expectancy & Breakdowns' },
  { feature: 'Indian Taxation & Charges', free: true, pro: true },
  { feature: 'Trading Psychology & Mistake Leakage', free: true, pro: true },
  { feature: 'Capital & Account Ledger', free: true, pro: true },
  { feature: 'Multi-Segment Filters', free: true, pro: true },
  { feature: 'Post-Expiry History & Export', free: true, pro: true },
];


  const renderVal = (val: string | boolean, isPro?: boolean) => {
    if (val === true) return <Check size={16} color="var(--profit)" />;
    if (val === false) return <Minus size={16} color="var(--muted)" style={{ opacity: 0.6 }} />;
    return <span style={{ fontWeight: isPro ? 700 : 500, color: isPro ? 'var(--profit)' : 'var(--text)' }}>{val}</span>;
  };

  return (
    <div style={{ marginTop: '30px' }}>
      <h3 style={{ textAlign: 'center', fontSize: '1.25rem', fontWeight: 800, margin: '0 0 16px', color: 'var(--text)' }}>
        Free vs. Pro Comparison Matrix
      </h3>
      <div className="tdp-card tdp-table-scroll">
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-strong)', background: 'var(--surface-elevated)', textAlign: 'left' }}>
              <th style={{ padding: '12px 16px', color: 'var(--text)' }}>Capability</th>
              <th style={{ padding: '12px 16px', color: 'var(--text)' }}>Free (₹0)</th>
              <th style={{ padding: '12px 16px', color: 'var(--profit)' }}>Pro</th>
            </tr>
          </thead>
          <tbody>
            {MATRIX_ROWS.map((r) => (
              <tr key={r.feature} style={{ borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: '11px 16px', color: 'var(--text)', fontWeight: 500 }}>{r.feature}</td>
                <td style={{ padding: '11px 16px' }}>{renderVal(r.free)}</td>
                <td style={{ padding: '11px 16px' }}>{renderVal(r.pro, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
