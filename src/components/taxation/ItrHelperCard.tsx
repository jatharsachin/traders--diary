import React from 'react';
import { FileText, Printer, Copy } from 'lucide-react';
import type { TaxComputation } from '../../utils/taxationSummary';
import { formatIndianTable } from '../../utils/indianCurrency';
import { toast } from '../../utils/toast';

interface ItrHelperCardProps {
  calc: TaxComputation;
  selectedFY: string;
  taxpayerLabel: string;
  isPnlVisible: boolean;
}

export const ItrHelperCard: React.FC<ItrHelperCardProps> = ({
  calc,
  selectedFY,
  taxpayerLabel,
  isPnlVisible,
}) => {
  const fmt = (val: number) => (isPnlVisible ? formatIndianTable(val) : '••••');

  const handleCopyForCA = () => {
    const lines = [
      `TradeDiary Pro — CA / ITR Planning Summary (${selectedFY} | ${taxpayerLabel})`,
      `Recommended Form: ${calc.recommendedItr}`,
      `Speculative (Intraday Equity): ${formatIndianTable(calc.speculativeNet)}`,
      `Non-Speculative (F&O / Commodity / Currency): ${formatIndianTable(calc.nonSpeculativeNet)}`,
      `STCG (Sec 111A): ${formatIndianTable(calc.stcgNet)} | Est. Tax: ${formatIndianTable(calc.stcgTax)}`,
      `LTCG (Sec 112A): ${formatIndianTable(calc.ltcgNet)} | Exemption Used: ${formatIndianTable(calc.ltcgExemptionUsed)} | Est. Tax: ${formatIndianTable(calc.ltcgTax)}`,
      `ICAI Turnover (Abs P&L + Opt Sale Prem): ${formatIndianTable(calc.totalIcaiTurnover)} | Audit: ${calc.auditStatus}`,
      `Total Estimated Tax: ${formatIndianTable(calc.totalEstimatedTax)} | Net Payable/(Refund): ${formatIndianTable(calc.netTaxPayableOrRefund)}`,
      `Disclaimer: Estimate only — verify with your CA before filing.`,
    ];
    navigator.clipboard
      ?.writeText(lines.join('\n'))
      .then(() => toast.success('CA summary copied to clipboard!'))
      .catch(() => toast.error('Could not copy summary'));
  };

  return (
    <div className="glass-card" style={{ padding: '18px 20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FileText size={16} color="#38bdf8" />
          <h3 style={{ fontSize: '0.94rem', fontWeight: 700, margin: 0 }}>
            ITR Helper &amp; CA Summary ({selectedFY})
          </h3>
          <span className="badge" style={{ fontSize: '0.68rem', background: 'rgba(245, 158, 11, 0.14)', color: 'var(--warning)', border: '1px solid rgba(245, 158, 11, 0.35)' }}>
            Estimate Only — Verify with CA
          </span>
        </div>
        <div style={{ display: 'flex', gap: '8px' }} className="no-print">
          <button
            type="button"
            className="btn btn-secondary"
            style={{ height: '30px', padding: '0 10px', fontSize: '0.74rem' }}
            onClick={handleCopyForCA}
          >
            <Copy size={13} />
            <span>Copy CA Summary</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ height: '30px', padding: '0 10px', fontSize: '0.74rem' }}
            onClick={() => window.print()}
          >
            <Printer size={13} />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', fontSize: '0.76rem' }}>
        <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
          <div style={{ color: 'var(--text-dim)', fontSize: '0.68rem' }}>Likely ITR Form</div>
          <div style={{ fontWeight: 700, marginTop: '2px' }}>{calc.recommendedItr}</div>
        </div>
        <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
          <div style={{ color: 'var(--text-dim)', fontSize: '0.68rem' }}>Speculative / Non-Speculative</div>
          <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', marginTop: '2px' }}>
            {fmt(calc.speculativeNet)} / {fmt(calc.nonSpeculativeNet)}
          </div>
        </div>
        <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
          <div style={{ color: 'var(--text-dim)', fontSize: '0.68rem' }}>STCG / LTCG Net</div>
          <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', marginTop: '2px' }}>
            {fmt(calc.stcgNet)} / {fmt(calc.ltcgNet)}
          </div>
        </div>
        <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
          <div style={{ color: 'var(--text-dim)', fontSize: '0.68rem' }}>ICAI Turnover · Audit</div>
          <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', marginTop: '2px' }}>
            {fmt(calc.totalIcaiTurnover)} · {calc.auditStatus}
          </div>
        </div>
        <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
          <div style={{ color: 'var(--text-dim)', fontSize: '0.68rem' }}>Total Est. Tax</div>
          <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', marginTop: '2px', color: 'var(--warning)' }}>
            {fmt(calc.totalEstimatedTax)}
          </div>
        </div>
      </div>
    </div>
  );
};
