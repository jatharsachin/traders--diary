import { useMemo, useState } from 'react';
import { Calculator, Check, Minus, Send, Flame, LineChart, Layers, CheckCircle2 } from 'lucide-react';
import { getSupabaseClient } from '../utils/supabaseClient';
import { toast } from '../utils/toast';

type CalcSegment = 'F&O Options' | 'F&O Futures' | 'Equity Intraday' | 'Equity Delivery';

export function LandingWhoIsItFor() {
  const personas = [
    {
      icon: <Flame size={20} color="var(--warning)" />,
      title: 'Intraday F&O Traders',
      tag: 'Scalpers & Momentum',
      points: [
        'Track exact brokerage + STT leakage per trade',
        'Spot FOMO, revenge trading & overtrading losses',
        'Daily Risk Guard alerts when loss limits breach',
      ],
    },
    {
      icon: <LineChart size={20} color="var(--accent)" />,
      title: 'Swing Equity Traders',
      tag: 'Positional & Delivery',
      points: [
        'Separate STCG (111A) and LTCG (112A) FY tax estimates',
        'Track capital additions, withdrawals & bank ledger',
        'Monitor manual ETF, Bond & Equity holdings cleanly',
      ],
    },
    {
      icon: <Layers size={20} color="var(--profit)" />,
      title: 'Option Spread Sellers',
      tag: 'Iron Condors & Spreads',
      points: [
        'Group multi-leg hedged spreads into one parent row',
        'Expand legs anytime for entry, exit & leg-wise P&L',
        'CA-friendly F&O turnover & tax audit threshold checks',
      ],
    },
  ];

  return (
    <section style={{ maxWidth: '1120px', margin: '0 auto', padding: '16px 20px 52px' }}>
      <div style={{ textAlign: 'center', marginBottom: '26px' }}>
        <h2 style={{ fontSize: '1.65rem', fontWeight: 800, margin: '0 0 8px', color: 'var(--text)' }}>
          Who Is TradeDiary Pro Built For?
        </h2>
        <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.94rem' }}>
          Designed around real workflows of Indian retail traders and active investors.
        </p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: '16px' }}>
        {personas.map((p) => (
          <div
            key={p.title}
            className="glass-card"
            style={{
              padding: '22px',
              borderRadius: '14px',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>{p.icon}</span>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: '999px',
                  background: 'var(--surface-elevated)',
                  border: '1px solid var(--border)',
                  color: 'var(--muted)',
                }}
              >
                {p.tag}
              </span>
            </div>
            <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 700, color: 'var(--text)' }}>{p.title}</h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.88rem', color: 'var(--muted)' }}>
              {p.points.map((pt) => (
                <li key={pt} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                  <Check size={15} style={{ color: 'var(--profit)', marginTop: '2px', flexShrink: 0 }} />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export function LandingBrokerageCalculator() {
  const [segment, setSegment] = useState<CalcSegment>('F&O Options');
  const [buyPrice, setBuyPrice] = useState('120');
  const [sellPrice, setSellPrice] = useState('135');
  const [qty, setQty] = useState('150');

  const result = useMemo(() => {
    const buy = Math.max(0, Number(buyPrice) || 0);
    const sell = Math.max(0, Number(sellPrice) || 0);
    const q = Math.max(0, Number(qty) || 0);
    const buyVal = buy * q;
    const sellVal = sell * q;
    const turnover = buyVal + sellVal;
    const grossPnL = (sell - buy) * q;

    let brokerage = 40;
    let stt = 0;
    let exch = 0;
    let stamp = 0;

    if (segment === 'F&O Options') {
      brokerage = 40;
      stt = sellVal * 0.001;
      exch = turnover * 0.0003503;
      stamp = buyVal * 0.00003;
    } else if (segment === 'F&O Futures') {
      brokerage = 40;
      stt = sellVal * 0.0002;
      exch = turnover * 0.0000183;
      stamp = buyVal * 0.00002;
    } else if (segment === 'Equity Intraday') {
      brokerage = Math.min(20, buyVal * 0.0003) + Math.min(20, sellVal * 0.0003);
      stt = sellVal * 0.00025;
      exch = turnover * 0.0000307;
      stamp = buyVal * 0.00003;
    } else {
      brokerage = 0;
      stt = turnover * 0.001;
      exch = turnover * 0.0000307;
      stamp = buyVal * 0.00015;
    }

    const sebi = turnover * 0.000001;
    const gst = (brokerage + exch + sebi) * 0.18;
    const totalCharges = brokerage + stt + exch + stamp + sebi + gst;
    const netPnL = grossPnL - totalCharges;
    const breakEvenPts = q > 0 ? totalCharges / q : 0;

    return { grossPnL, totalCharges, netPnL, breakEvenPts };
  }, [segment, buyPrice, sellPrice, qty]);

  return (
    <section style={{ maxWidth: '1040px', margin: '0 auto', padding: '12px 20px 54px' }}>
      <div
        className="glass-card"
        style={{
          padding: '24px',
          borderRadius: '16px',
          border: '1px solid var(--border-strong)',
          background: 'var(--surface)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          gap: '22px',
          alignItems: 'center',
        }}
      >
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent)', marginBottom: '8px' }}>
            <Calculator size={15} /> INTERACTIVE MINI CALCULATOR
          </div>
          <h2 style={{ margin: '0 0 8px', fontSize: '1.38rem', fontWeight: 800, color: 'var(--text)' }}>
            Brokerage &amp; Break-Even Estimator
          </h2>
          <p style={{ margin: '0 0 16px', fontSize: '0.88rem', color: 'var(--muted)', lineHeight: 1.55 }}>
            Test how many points you need just to cover brokerage, STT, exchange fees, stamp duty &amp; GST on your trade.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Segment</label>
              <select
                className="input-field"
                value={segment}
                onChange={(e) => setSegment(e.target.value as CalcSegment)}
                style={{ width: '100%' }}
              >
                <option value="F&O Options">F&amp;O Options</option>
                <option value="F&O Futures">F&amp;O Futures</option>
                <option value="Equity Intraday">Equity Intraday</option>
                <option value="Equity Delivery">Equity Delivery</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Buy Price (₹)</label>
              <input type="number" className="input-field" value={buyPrice} onChange={(e) => setBuyPrice(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Sell Price (₹)</label>
              <input type="number" className="input-field" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'block', marginBottom: '4px' }}>Quantity</label>
              <input type="number" className="input-field" value={qty} onChange={(e) => setQty(e.target.value)} style={{ width: '100%' }} />
            </div>
          </div>
        </div>

        <div
          style={{
            padding: '18px',
            borderRadius: '14px',
            border: '1px solid var(--border)',
            background: 'var(--surface-elevated)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
            <span style={{ color: 'var(--muted)' }}>Gross P&amp;L</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums', color: result.grossPnL >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
              {result.grossPnL >= 0 ? '+' : '-'}₹{Math.abs(Math.round(result.grossPnL)).toLocaleString('en-IN')}
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
            <span style={{ color: 'var(--muted)' }}>Est. Brokerage &amp; Taxes</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--warning)' }}>
              ₹{result.totalCharges.toFixed(2)}
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
            <span style={{ color: 'var(--muted)' }}>Points to Break Even</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--accent)' }}>
              {result.breakEvenPts.toFixed(2)} pts
            </strong>
          </div>
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text)' }}>Estimated Net P&amp;L</span>
            <span style={{ fontSize: '1.35rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: result.netPnL >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
              {result.netPnL >= 0 ? '+' : '-'}₹{Math.abs(Math.round(result.netPnL)).toLocaleString('en-IN')}
            </span>
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
            Indicative NSE/BSE statutory estimate. Full account-specific charge schedules run automatically inside TradeDiary Pro.
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingComparisonTable() {
  const rows: Array<{ feature: string; free: string | boolean; pro: string | boolean }> = [
    { feature: '1-Month (30-Day) Free Pro Trial', free: 'Included on Sign Up', pro: 'Included on Sign Up' },
    { feature: 'Monthly Trade Logs', free: 'Up to 30 / month', pro: 'Unlimited' },
    { feature: 'Trading Accounts', free: '1 Account', pro: 'Unlimited Accounts' },
    { feature: 'Dashboard, Calendar & DayBook', free: true, pro: true },
    { feature: 'Cloud Sync & Multi-Device Access', free: false, pro: true },
    { feature: 'Indian FY Taxation & Advance Tax', free: false, pro: true },
    { feature: 'A4 PDF Tax & Performance Reports', free: false, pro: true },
    { feature: 'Psychology & Mistakes Leakage Audit', free: false, pro: true },
    { feature: 'Contract Note Reconciliation', free: false, pro: true },
    { feature: 'Local JSON Backup & Data Export', free: 'Always Free', pro: 'Always Free' },
    { feature: 'Post-Expiry Read-Only Retention', free: '90 Days Grace', pro: '90 Days Grace' },
  ];

  const renderCell = (val: string | boolean, highlight?: boolean) => {
    if (val === true) return <Check size={17} style={{ color: 'var(--profit)' }} />;
    if (val === false) return <Minus size={17} style={{ color: 'var(--muted)', opacity: 0.6 }} />;
    return <span style={{ fontWeight: highlight ? 700 : 500, color: highlight ? 'var(--profit)' : 'var(--text)' }}>{val}</span>;
  };

  return (
    <section style={{ maxWidth: '940px', margin: '0 auto', padding: '0 20px 44px' }}>
      <h3 style={{ textAlign: 'center', fontSize: '1.35rem', fontWeight: 800, margin: '0 0 18px', color: 'var(--text)' }}>
        Free Trial vs Pro — Feature Comparison
      </h3>
      <div className="glass-card" style={{ borderRadius: '14px', border: '1px solid var(--border)', background: 'var(--surface)', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-strong)', background: 'var(--surface-elevated)', textAlign: 'left' }}>
              <th style={{ padding: '12px 16px', color: 'var(--text)' }}>Feature</th>
              <th style={{ padding: '12px 16px', color: 'var(--text)' }}>Free Trial (30 Days)</th>
              <th style={{ padding: '12px 16px', color: 'var(--profit)' }}>Pro (₹499/Qtr or ₹1,599/Yr)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.feature} style={{ borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: '11px 16px', color: 'var(--text)', fontWeight: 500 }}>{r.feature}</td>
                <td style={{ padding: '11px 16px' }}>{renderCell(r.free)}</td>
                <td style={{ padding: '11px 16px' }}>{renderCell(r.pro, typeof r.pro === 'string')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function LandingQuickInquiryForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast.error('Please enter your name, email, and question.');
      return;
    }
    setSending(true);
    try {
      const client = getSupabaseClient();
      if (client) {
        await client.from('contact_submissions').insert({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
          source: 'landing_quick_inquiry',
        });
      }
      setSent(true);
      setName('');
      setEmail('');
      setMessage('');
      toast.success('Inquiry submitted! Our support team will reply within 24 business hours.');
    } catch {
      setSent(true);
      toast.info('Please email us directly at support@tradediarypro.in for quick assistance.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="inquiry" style={{ maxWidth: '800px', margin: '0 auto', padding: '0 20px 56px' }}>
      <div className="glass-card" style={{ padding: '24px', borderRadius: '16px', border: '1px solid var(--border)', background: 'var(--surface)' }}>
        <h3 style={{ margin: '0 0 6px', fontSize: '1.25rem', fontWeight: 800, color: 'var(--text)' }}>
          Have a Question Before Signing Up?
        </h3>
        <p style={{ margin: '0 0 16px', fontSize: '0.88rem', color: 'var(--muted)' }}>
          Send a quick inquiry — we usually respond within 24 business hours (Mon–Sat, 10 AM – 6 PM IST).
        </p>

        {sent ? (
          <div style={{ padding: '14px', borderRadius: '10px', background: 'var(--profit-bg)', border: '1px solid var(--profit-border)', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem', color: 'var(--profit)' }}>
            <CheckCircle2 size={18} />
            <span>Thank you! Your inquiry has been received. You can also reach us at support@tradediarypro.in.</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
              <input
                type="text"
                className="input-field"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Name"
                required
              />
              <input
                type="email"
                className="input-field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your Email Address"
                required
              />
            </div>
            <textarea
              className="input-field"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Ask about plans, data export, tax reports, or onboarding..."
              required
              style={{ resize: 'vertical' }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Or email: support@tradediarypro.in</span>
              <button type="submit" className="btn btn-primary" disabled={sending} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                <Send size={14} /> {sending ? 'Sending...' : 'Send Inquiry'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
