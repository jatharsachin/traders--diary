import { useState } from 'react';
import { LayoutDashboard, ListOrdered, Percent, Brain, Wallet, Check, Maximize2 } from 'lucide-react';
import { ScreenshotLightbox } from './ScreenshotLightbox';

type TourId = 'dashboard' | 'logs' | 'taxation' | 'psychology' | 'ledger';

const WORKSPACES: Array<{
  id: TourId;
  title: string;
  screenshot: string;
  summary: string;
  callouts: string[];
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'dashboard',
    title: 'Analytics Dashboard',
    screenshot: '/screenshots/dashboard.png',
    summary: 'Net equity curve, win rate, profit factor, expectancy, and segment performance in one clean view.',
    callouts: ['Realized Net P&L after statutory charges', 'Account-wise & FY-wise instant filtering'],
    icon: LayoutDashboard,
  },
  {
    id: 'logs',
    title: 'Manual Trade Logs',
    screenshot: '/screenshots/logs.png',
    summary: 'Fast Quick Entry for live-market logging plus Full Trade Form for setup tags, rationale, stop-loss, and targets.',
    callouts: ['Hedged spreads grouped cleanly under one parent row', 'Expandable legs with full charge breakdown'],
    icon: ListOrdered,
  },
  {
    id: 'taxation',
    title: 'Indian Taxation & Charges',
    screenshot: '/screenshots/taxation.png',
    summary: 'Gross vs. Net clarity across brokerage, STT, exchange fees, GST, FY-wise (April–March) summaries, and turnover tracking.',
    callouts: ['STCG (111A) & LTCG (112A) FY-aware estimates', 'CA-friendly print/PDF summary for tax review'],
    icon: Percent,
  },
  {
    id: 'psychology',
    title: 'Trading Psychology',
    screenshot: '/screenshots/psychology.png',
    summary: 'Emotion and mistake tagging (FOMO, hesitation, revenge, disciplined) correlated directly to rupee P&L.',
    callouts: ['See exact rupee cost of emotional trades', 'Weekly Review & Risk Guard discipline checks'],
    icon: Brain,
  },
  {
    id: 'ledger',
    title: 'Capital & Account Ledger',
    screenshot: '/screenshots/ledger.png',
    summary: 'Deposits, withdrawals, realized P&L, and running account balance reconciliation.',
    callouts: ['Separates capital additions from trading P&L', 'Manual investment holdings tracked cleanly'],
    icon: Wallet,
  },
];

export function ProductTour() {
  const [activeId, setActiveId] = useState<TourId>('dashboard');
  const [zoomed, setZoomed] = useState<{ src: string; title: string } | null>(null);

  const active = WORKSPACES.find((w) => w.id === activeId) || WORKSPACES[0];

  return (
    <section id="tour" className="tdp-container" style={{ paddingBlock: '58px' }}>
      <div style={{ textAlign: 'center', marginBottom: '28px' }}>
        <div className="tdp-eyebrow" style={{ marginBottom: '10px' }}>INSIDE TRADEDIARY PRO</div>
        <h2 className="tdp-h2">Five Dedicated Workspaces. Zero Spreadsheet Clutter.</h2>
      </div>

      <div className="tdp-tour-layout">
        {/* Left Rail / Mobile Pills */}
        <div className="tdp-tour-rail" role="tablist" aria-label="Product tour workspaces">
          {WORKSPACES.map((w) => {
            const Icon = w.icon;
            const isActive = w.id === activeId;
            return (
              <button
                key={w.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveId(w.id)}
                className={isActive ? 'btn btn-primary' : 'btn btn-secondary'}
                style={{
                  justifyContent: 'flex-start',
                  gap: '10px',
                  padding: '11px 14px',
                  whiteSpace: 'nowrap',
                  textAlign: 'left',
                  fontSize: '0.86rem',
                }}
              >
                <Icon size={16} />
                <span>{w.title}</span>
              </button>
            );
          })}
        </div>

        {/* Right Preview Frame */}
        <div key={active.id} className="tdp-screenshot-frame tdp-fade-in">
          <div
            style={{
              padding: '12px 16px',
              borderBottom: '1px solid var(--border)',
              background: 'var(--surface)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ display: 'flex', gap: '6px', paddingRight: '4px' }} aria-hidden="true">
                <span style={{ width: 9, height: 9, borderRadius: '999px', background: '#ef4444', opacity: 0.75 }} />
                <span style={{ width: 9, height: 9, borderRadius: '999px', background: '#f59e0b', opacity: 0.75 }} />
                <span style={{ width: 9, height: 9, borderRadius: '999px', background: '#10b981', opacity: 0.75 }} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text)' }}>{active.title}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{active.summary}</div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ fontSize: '0.75rem', padding: '5px 10px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              onClick={() => setZoomed({ src: active.screenshot, title: active.title })}
            >
              <Maximize2 size={13} /> Zoom
            </button>
          </div>

          <div
            style={{ cursor: 'zoom-in', aspectRatio: '16 / 9', background: '#0b0d12' }}
            onClick={() => setZoomed({ src: active.screenshot, title: active.title })}
          >
            <img
              src={active.screenshot}
              alt={`${active.title} workspace screenshot`}
              loading="lazy"
              decoding="async"
              width={1366}
              height={768}
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
            />
          </div>

          <div
            style={{
              padding: '10px 16px',
              borderTop: '1px solid var(--border)',
              background: 'var(--surface)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px 22px',
              fontSize: '0.8rem',
              color: 'var(--text)',
            }}
          >
            {active.callouts.map((c) => (
              <span key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Check size={14} color="var(--profit)" /> {c}
              </span>
            ))}
          </div>
        </div>
      </div>

      {zoomed && <ScreenshotLightbox src={zoomed.src} title={zoomed.title} onClose={() => setZoomed(null)} />}
    </section>
  );
}
