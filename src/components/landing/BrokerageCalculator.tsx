import { useMemo, useState } from 'react';
import { Calculator, ChevronDown, ChevronUp } from 'lucide-react';
import { calculateIndicativeBrokerage, type CalculatorSegment } from '../../utils/brokerageMath';
import { formatINR, formatSignedINR } from '../../utils/formatINR';

const SEGMENTS: CalculatorSegment[] = [
  'Equity Intraday',
  'Equity Delivery',
  'F&O Options',
  'F&O Futures',
  'Commodity / Currency',
];

export function BrokerageCalculator() {
  const [segment, setSegment] = useState<CalculatorSegment>('F&O Options');
  const [buyPrice, setBuyPrice] = useState('120');
  const [sellPrice, setSellPrice] = useState('135');
  const [quantity, setQuantity] = useState('150');
  const [brokeragePerOrder, setBrokeragePerOrder] = useState('20');
  const [showBreakdown, setShowBreakdown] = useState(false);

  const res = useMemo(
    () =>
      calculateIndicativeBrokerage({
        segment,
        buyPrice: Number(buyPrice) || 0,
        sellPrice: Number(sellPrice) || 0,
        quantity: Number(quantity) || 0,
        brokeragePerOrder: Number(brokeragePerOrder) || 0,
      }),
    [segment, buyPrice, sellPrice, quantity, brokeragePerOrder]
  );

  return (
    <section id="calculator" className="tdp-container" style={{ paddingBottom: '58px' }}>
      <div style={{ textAlign: 'center', marginBottom: '26px' }}>
        <div className="tdp-eyebrow" style={{ marginBottom: '10px' }}>
          <Calculator size={13} /> NET EDGE CALCULATOR
        </div>
        <h2 className="tdp-h2">Know Your Exact Break-Even Before You Enter.</h2>
      </div>

      <div className="tdp-card tdp-two-col" style={{ padding: '24px' }}>
        {/* Inputs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Segment</label>
            <select className="input-field" value={segment} onChange={(e) => setSegment(e.target.value as CalculatorSegment)} style={{ width: '100%' }}>
              {SEGMENTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Buy Price (₹)</label>
              <input type="number" className="input-field tdp-mono" value={buyPrice} onChange={(e) => setBuyPrice(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Sell Price (₹)</label>
              <input type="number" className="input-field tdp-mono" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} style={{ width: '100%' }} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Quantity</label>
              <input type="number" className="input-field tdp-mono" value={quantity} onChange={(e) => setQuantity(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Flat Brokerage / Order (₹)</label>
              <input type="number" className="input-field tdp-mono" value={brokeragePerOrder} onChange={(e) => setBrokeragePerOrder(e.target.value)} style={{ width: '100%' }} />
            </div>
          </div>
        </div>

        {/* Live Outputs */}
        <div
          style={{
            padding: '18px',
            borderRadius: '12px',
            background: 'var(--surface-elevated)',
            border: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
            <span style={{ color: 'var(--muted)' }}>Gross P&amp;L</span>
            <strong className="tdp-mono" style={{ color: res.grossPnL >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
              {formatSignedINR(res.grossPnL, 0)}
            </strong>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.9rem' }}>
            <button
              type="button"
              onClick={() => setShowBreakdown((v) => !v)}
              style={{
                background: 'transparent',
                border: 'none',
                padding: 0,
                color: 'var(--muted)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '0.9rem',
              }}
            >
              <span>Estimated Total Statutory Charges</span>
              {showBreakdown ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            <strong className="tdp-mono" style={{ color: 'var(--warning)' }}>
              {formatINR(res.totalCharges, 2)}
            </strong>
          </div>

          {showBreakdown && (
            <div
              className="tdp-mono"
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                fontSize: '0.76rem',
                color: 'var(--muted)',
                display: 'grid',
                gridTemplateColumns: '1fr auto',
                gap: '4px 12px',
              }}
            >
              <span>Brokerage</span><span>{formatINR(res.brokerage, 2)}</span>
              <span>STT / CTT</span><span>{formatINR(res.sttOrCtt, 2)}</span>
              <span>Exchange Transaction</span><span>{formatINR(res.exchangeTxn, 2)}</span>
              <span>SEBI Turnover Fee</span><span>{formatINR(res.sebiFee, 2)}</span>
              <span>Stamp Duty</span><span>{formatINR(res.stampDuty, 2)}</span>
              <span>GST (18%)</span><span>{formatINR(res.gst, 2)}</span>
            </div>
          )}

          <div
            style={{
              padding: '9px 12px',
              borderRadius: '8px',
              background: 'var(--accent-subtle)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text)' }}>Points to Break Even</span>
            <strong className="tdp-mono" style={{ color: 'var(--accent)', fontSize: '1.02rem' }}>
              {res.breakEvenPoints.toFixed(2)} pts
            </strong>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text)' }}>Estimated Net P&amp;L</span>
            <span className="tdp-mono" style={{ fontSize: '1.35rem', fontWeight: 800, color: res.netPnL >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
              {formatSignedINR(res.netPnL, 0)}
            </span>
          </div>

          <div style={{ fontSize: '0.73rem', color: 'var(--muted)' }}>
            Indicative statutory estimates for planning; verify final contract notes for tax filing.
          </div>
        </div>
      </div>
    </section>
  );
}
