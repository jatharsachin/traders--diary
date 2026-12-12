import { useState } from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';

type ProfileId = 'intraday' | 'seller' | 'swing' | 'commodity';

const PROFILES: Record<
  ProfileId,
  {
    shortLabel: string;
    strategy: string;
    grossPnL: string;
    charges: string;
    netPnL: string;
    primaryLabel: string;
    primaryMetric: string;
    discipline: string;
    leakAlert: string;
    curvePath: string;
    areaPath: string;
  }
> = {
  intraday: {
    shortLabel: 'Intraday Equity',
    strategy: 'ORB Momentum',
    grossPnL: '+₹1,14,200',
    charges: '₹16,840',
    netPnL: '+₹97,360',
    primaryLabel: 'Avg R-Multiple',
    primaryMetric: '1.84R',
    discipline: '82%',
    leakAlert: 'Revenge trades post 2:15 PM',
    curvePath: 'M0 78 L40 65 L80 70 L120 50 L160 56 L200 36 L240 40 L280 22 L320 12',
    areaPath: 'M0 78 L40 65 L80 70 L120 50 L160 56 L200 36 L240 40 L280 22 L320 12 L320 90 L0 90 Z',
  },
  seller: {
    shortLabel: 'F&O Option Seller',
    strategy: 'NIFTY Iron Condor',
    grossPnL: '+₹1,62,400',
    charges: '₹19,550',
    netPnL: '+₹1,42,850',
    primaryLabel: 'Win Rate / Expectancy',
    primaryMetric: '71.4% • +₹3,174',
    discipline: '88%',
    leakAlert: 'Early exit on winning spreads',
    curvePath: 'M0 76 L45 70 L90 61 L135 55 L180 46 L225 38 L270 28 L320 15',
    areaPath: 'M0 76 L45 70 L90 61 L135 55 L180 46 L225 38 L270 28 L320 15 L320 90 L0 90 Z',
  },
  swing: {
    shortLabel: 'Swing Trader',
    strategy: 'Breakout Positional',
    grossPnL: '+₹2,29,100',
    charges: '₹10,700',
    netPnL: '+₹2,18,400',
    primaryLabel: 'Avg Holding / Max DD',
    primaryMetric: '9.4d • -4.1%',
    discipline: '91%',
    leakAlert: 'Oversizing before quarterly results',
    curvePath: 'M0 82 L40 74 L80 65 L120 67 L160 49 L200 40 L240 28 L280 20 L320 8',
    areaPath: 'M0 82 L40 74 L80 65 L120 67 L160 49 L200 40 L240 28 L280 20 L320 8 L320 90 L0 90 Z',
  },
  commodity: {
    shortLabel: 'Commodity & Currency',
    strategy: 'MCX Crude / Currency Hedge',
    grossPnL: '+₹88,900',
    charges: '₹11,420',
    netPnL: '+₹77,480',
    primaryLabel: 'Session Split (AM/PM)',
    primaryMetric: '38% / 62%',
    discipline: '86%',
    leakAlert: 'Over-trading US inventory spikes',
    curvePath: 'M0 74 L40 68 L80 71 L120 56 L160 51 L200 44 L240 33 L280 27 L320 19',
    areaPath: 'M0 74 L40 68 L80 71 L120 56 L160 51 L200 44 L240 33 L280 27 L320 19 L320 90 L0 90 Z',
  },
};

export function TraderProfileSwitcher() {
  const [activeId, setActiveId] = useState<ProfileId>('seller');
  const p = PROFILES[activeId];

  return (
    <div
      className="tdp-card"
      style={{
        padding: '18px',
        border: '1px solid var(--border-strong)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <Sparkles size={14} color="var(--profit)" /> LIVE TRADER-PROFILE SWITCHER
        </span>
        <span style={{ fontSize: '0.72rem', color: 'var(--accent)', fontWeight: 600 }}>{p.strategy}</span>
      </div>

      {/* Segmented Switcher */}
      <div
        role="tablist"
        aria-label="Sample trader profiles"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: '6px',
          padding: '4px',
          borderRadius: '10px',
          background: 'var(--surface-elevated)',
          border: '1px solid var(--border)',
        }}
      >
        {(Object.keys(PROFILES) as ProfileId[]).map((id) => {
          const active = id === activeId;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveId(id)}
              className={active ? 'btn btn-primary' : 'btn btn-secondary'}
              style={{
                fontSize: '0.75rem',
                padding: '6px 8px',
                border: active ? undefined : 'none',
                background: active ? undefined : 'transparent',
              }}
            >
              {PROFILES[id].shortLabel}
            </button>
          );
        })}
      </div>

      {/* Metrics */}
      <div key={activeId} className="tdp-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div style={{ padding: '11px', borderRadius: '10px', background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>NET P&amp;L (AFTER CHARGES)</div>
            <div className="tdp-mono" style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--profit)' }}>
              {p.netPnL}
            </div>
            <div className="tdp-mono" style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
              Gross {p.grossPnL} • Charges {p.charges}
            </div>
          </div>
          <div style={{ padding: '11px', borderRadius: '10px', background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>{p.primaryLabel.toUpperCase()}</div>
            <div className="tdp-mono" style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--text)', marginTop: '2px' }}>
              {p.primaryMetric}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--accent)', fontWeight: 600 }}>
              Discipline Score: {p.discipline}
            </div>
          </div>
        </div>

        {/* Equity Curve */}
        <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}>
          <svg viewBox="0 0 320 90" style={{ width: '100%', height: '84px', display: 'block' }} aria-hidden="true">
            <defs>
              <linearGradient id="tdpSwitcherGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--profit)" stopOpacity="0.32" />
                <stop offset="100%" stopColor="var(--profit)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={p.areaPath} fill="url(#tdpSwitcherGrad)" />
            <path d={p.curvePath} fill="none" stroke="var(--profit)" strokeWidth="2.4" />
          </svg>
        </div>

        {/* Leak Alert */}
        <div
          style={{
            padding: '9px 12px',
            borderRadius: '10px',
            background: 'var(--warning-bg)',
            border: '1px solid var(--warning-border)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.78rem',
            color: 'var(--warning)',
            fontWeight: 600,
          }}
        >
          <AlertTriangle size={14} style={{ flexShrink: 0 }} />
          <span>Leak Alert: {p.leakAlert}</span>
        </div>
      </div>

      <div style={{ fontSize: '0.72rem', color: 'var(--muted)', textAlign: 'center' }}>
        Interactive sample telemetry • Logged manually via Quick Entry
      </div>
    </div>
  );
}
