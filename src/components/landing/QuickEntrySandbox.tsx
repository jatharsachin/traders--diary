import { useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { calculateIndicativeBrokerage, type CalculatorSegment } from '../../utils/brokerageMath';
import { formatINR, formatSignedINR } from '../../utils/formatINR';

type EmotionTag = 'Disciplined' | 'FOMO' | 'Early Exit' | 'Revenge';

interface SampleRow {
  id: string;
  segment: CalculatorSegment;
  direction: 'BUY' | 'SELL';
  qty: number;
  entry: number;
  exit: number;
  emotion: EmotionTag;
  gross: number;
  charges: number;
  net: number;
}

const INITIAL_ROWS: SampleRow[] = [
  {
    id: 'init-1',
    segment: 'F&O Options',
    direction: 'BUY',
    qty: 150,
    entry: 112,
    exit: 128,
    emotion: 'Disciplined',
    gross: 2400,
    charges: 78.4,
    net: 2321.6,
  },
];

const EMOTION_TAGS: EmotionTag[] = ['Disciplined', 'FOMO', 'Early Exit', 'Revenge'];

export function QuickEntrySandbox() {
  const [segment, setSegment] = useState<CalculatorSegment>('Equity Intraday');
  const [direction, setDirection] = useState<'BUY' | 'SELL'>('BUY');
  const [entry, setEntry] = useState('540');
  const [exit, setExit] = useState('552');
  const [qty, setQty] = useState('100');
  const [emotion, setEmotion] = useState<EmotionTag>('Disciplined');
  const [rows, setRows] = useState<SampleRow[]>(INITIAL_ROWS);

  const handleLog = (e: React.FormEvent) => {
    e.preventDefault();
    const en = Math.max(0, Number(entry) || 0);
    const ex = Math.max(0, Number(exit) || 0);
    const q = Math.max(1, Number(qty) || 1);
    const buyPrice = direction === 'BUY' ? en : ex;
    const sellPrice = direction === 'BUY' ? ex : en;
    const calc = calculateIndicativeBrokerage({ segment, buyPrice, sellPrice, quantity: q });

    setRows((prev) => [
      {
        id: `demo-${Date.now()}`,
        segment,
        direction,
        qty: q,
        entry: en,
        exit: ex,
        emotion,
        gross: calc.grossPnL,
        charges: calc.totalCharges,
        net: calc.netPnL,
      },
      ...prev.slice(0, 3),
    ]);
  };

  const disciplinedCount = rows.filter((r) => r.emotion === 'Disciplined').length;
  const disciplineScore = Math.round((disciplinedCount / Math.max(1, rows.length)) * 100);

  return (
    <section className="tdp-container" style={{ paddingBottom: '56px' }}>
      <div style={{ textAlign: 'center', marginBottom: '26px' }}>
        <div className="tdp-eyebrow" style={{ marginBottom: '10px' }}>EXPERIENCE THE SPEED</div>
        <h2 className="tdp-h2">Log a Trade in 15 Seconds. No Account Login Needed.</h2>
      </div>

      <div className="tdp-two-col">
        <form onSubmit={handleLog} className="tdp-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '0.74rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Segment</label>
              <select className="input-field" value={segment} onChange={(e) => setSegment(e.target.value as CalculatorSegment)} style={{ width: '100%' }}>
                <option value="Equity Intraday">Equity Intraday</option>
                <option value="F&O Options">F&amp;O Options</option>
                <option value="Equity Delivery">Swing (Delivery)</option>
                <option value="Commodity / Currency">Commodity / Currency</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '0.74rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Direction</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                {(['BUY', 'SELL'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDirection(d)}
                    className={direction === d ? 'btn btn-primary' : 'btn btn-secondary'}
                    style={{ fontSize: '0.78rem', padding: '7px' }}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '0.74rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Entry ₹</label>
              <input type="number" className="input-field tdp-mono" value={entry} onChange={(e) => setEntry(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: '0.74rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Exit ₹</label>
              <input type="number" className="input-field tdp-mono" value={exit} onChange={(e) => setExit(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: '0.74rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Qty</label>
              <input type="number" className="input-field tdp-mono" value={qty} onChange={(e) => setQty(e.target.value)} style={{ width: '100%' }} />
            </div>
          </div>

          <div>
            <label style={{ fontSize: '0.74rem', color: 'var(--muted)', display: 'block', marginBottom: '6px' }}>Emotion Tag</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {EMOTION_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setEmotion(tag)}
                  className={emotion === tag ? 'btn btn-primary' : 'btn btn-secondary'}
                  style={{ fontSize: '0.74rem', padding: '5px 10px' }}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ marginTop: '4px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            <Plus size={15} /> Log Sample Trade
          </button>
        </form>

        {/* Live Log Preview */}
        <div className="tdp-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>LIVE SANDBOX JOURNAL</div>
              <div className="tdp-mono" style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--accent)' }}>
                Sample Discipline Score: {disciplineScore}%
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setRows(INITIAL_ROWS)}
              style={{ fontSize: '0.74rem', padding: '5px 10px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <RotateCcw size={12} /> Reset Demo
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {rows.map((r) => (
              <div
                key={r.id}
                className="tdp-fade-in"
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: 'var(--surface-elevated)',
                  border: '1px solid var(--border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--text)' }}>
                    {r.direction} • {r.segment} ({r.qty} qty)
                  </div>
                  <div className="tdp-mono" style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                    {formatINR(r.entry)} → {formatINR(r.exit)} • {r.emotion} • Chg {formatINR(r.charges, 2)}
                  </div>
                </div>
                <div className="tdp-mono" style={{ fontWeight: 800, fontSize: '0.92rem', color: r.net >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
                  {formatSignedINR(r.net, 0)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
