import { Lock } from 'lucide-react';
import type { LegalDocType } from '../LegalPages';

interface RetentionTimelineProps {
  onOpenLegal: (doc: LegalDocType) => void;
}

const STAGES = [
  {
    day: 'Day 0',
    title: 'Trial or Pro Ends',
    desc: 'Graceful downgrade to the ₹0 Free Plan. Zero surprise deductions.',
    color: 'var(--profit)',
  },
  {
    day: 'Days 1–60',
    title: 'Full Read-Only Archive',
    desc: 'All Pro history, logs, and ledgers remain viewable and exportable.',
    color: 'var(--accent)',
  },
  {
    day: 'Days 61–89',
    title: 'Clear Reminders',
    desc: 'Advance alerts before scheduled cleanup so you can renew or export safely.',
    color: 'var(--warning)',
  },
  {
    day: 'Day 90',
    title: 'Safe Scheduled Cleanup',
    desc: 'Only Pro-tier data exceeding Free limits is removed per our Retention Agreement.',
    color: 'var(--muted)',
  },
];

export function RetentionTimeline({ onOpenLegal }: RetentionTimelineProps) {
  return (
    <section className="tdp-container" style={{ maxWidth: '1040px', paddingBottom: '60px' }}>
      <div className="tdp-card" style={{ padding: '26px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '22px' }}>
          <div>
            <div className="tdp-eyebrow" style={{ marginBottom: '8px' }}>
              <Lock size={12} /> ZERO DATA HOSTAGE POLICY
            </div>
            <h2 className="tdp-h2">What Happens If You Pause or Don&apos;t Renew?</h2>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '0.8rem', padding: '7px 14px' }}
            onClick={() => onOpenLegal('retention')}
          >
            Data Retention Agreement
          </button>
        </div>

        <div className="tdp-timeline-grid">
          {STAGES.map((s, idx) => (
            <div
              key={s.day}
              style={{
                padding: '16px',
                borderRadius: '12px',
                background: 'var(--surface-elevated)',
                border: '1px solid var(--border)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div className="tdp-mono" style={{ fontSize: '0.74rem', fontWeight: 800, color: s.color }}>
                0{idx + 1} • {s.day}
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--text)' }}>{s.title}</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--muted)', lineHeight: 1.55 }}>{s.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
