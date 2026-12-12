import { ArrowRight, PlayCircle } from 'lucide-react';
import { TraderProfileSwitcher } from './TraderProfileSwitcher';

interface HeroSectionProps {
  onGetStarted: (mode?: 'signin' | 'signup') => void;
}

export function HeroSection({ onGetStarted }: HeroSectionProps) {
  return (
    <section className="tdp-hero-wrap">
      <div
        className="tdp-container tdp-hero-grid"
        style={{ paddingTop: '52px', paddingBottom: '56px', position: 'relative', zIndex: 1 }}
      >
        {/* Left Column (52%) */}
        <div className="tdp-fade-in">
          <div className="tdp-eyebrow" style={{ marginBottom: '18px' }}>
            <span className="tdp-live-dot" />
            <span>FOR INDIAN TRADERS • EQUITY • F&amp;O • COMMODITY • CURRENCY</span>
          </div>

          <h1 className="tdp-h1" style={{ marginBottom: '18px' }}>
            Stop Guessing Where Your Edge Bleeds. Track Net P&amp;L, Charges &amp; Discipline in One Journal.
          </h1>

          <p style={{ fontSize: '1.03rem', lineHeight: 1.65, color: 'var(--muted)', maxWidth: '580px', margin: '0 0 26px' }}>
            Turn every manual trade into real-time expectancy, Indian tax-ready ledgers, and behavioral insights—without
            ever linking an account password or credential.
          </p>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: '22px' }}>
            <div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onGetStarted('signup')}
                style={{ padding: '12px 24px', fontSize: '0.96rem', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              >
                Start 30-Day Free Pro Trial <ArrowRight size={17} />
              </button>
              <div style={{ marginTop: '6px', fontSize: '0.75rem', color: 'var(--muted)' }}>
                No credit card required • ₹0 Free plan after trial
              </div>
            </div>

            <a
              href="#tour"
              className="btn btn-secondary"
              style={{
                padding: '12px 20px',
                fontSize: '0.96rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                textDecoration: 'none',
              }}
            >
              <PlayCircle size={17} /> Explore Interactive Tour
            </a>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px 18px',
              fontSize: '0.82rem',
              color: 'var(--muted)',
              fontWeight: 600,
              paddingTop: '10px',
              borderTop: '1px solid var(--border)',
            }}
          >
            <span>✓ Quick Entry in &lt; 15 sec</span>
            <span>✓ Net P&amp;L after Indian charges</span>
            <span>✓ Zero external logins required</span>
          </div>
        </div>

        {/* Right Column (48%) */}
        <TraderProfileSwitcher />
      </div>
    </section>
  );
}
