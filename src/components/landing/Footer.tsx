import type { LegalDocType } from '../LegalPages';

interface FooterProps {
  onOpenLegal: (doc: LegalDocType) => void;
}

const LEGAL_LINKS: Array<{ doc: LegalDocType; label: string }> = [
  { doc: 'privacy', label: 'Privacy' },
  { doc: 'terms', label: 'Terms' },
  { doc: 'retention', label: 'Data Retention Agreement' },
  { doc: 'refund', label: 'Refund' },
  { doc: 'contact', label: 'Contact' },
  { doc: 'disclaimer', label: 'SEBI & Tax Disclaimer' },
];

export function Footer({ onOpenLegal }: FooterProps) {
  return (
    <footer
      id="tdp-landing-footer"
      style={{
        borderTop: '1px solid var(--border)',
        background: 'var(--surface)',
        padding: '32px 20px',
      }}
    >
      <div
        className="tdp-container"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text)' }}>TradeDiary Pro</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '3px' }}>
              TradeDiary Pro is a trading journal and analytics platform, not a SEBI-registered investment advisor or broker.
            </div>
          </div>

          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '0.84rem' }}>
            <a href="/about" className="tdp-nav-link">About</a>
            <a href="/#tour" className="tdp-nav-link">Tour</a>
            <a href="/features" className="tdp-nav-link">Features</a>
            <a href="/pricing" className="tdp-nav-link">Pricing</a>
            <a href="/faq" className="tdp-nav-link">FAQ</a>
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid var(--border)',
            paddingTop: '16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            fontSize: '0.82rem',
            color: 'var(--muted)',
          }}
        >
          <span>© {new Date().getFullYear()} TradeDiary Pro. All rights reserved.</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px' }}>
            <a href="/cancellation-policy" className="tdp-nav-link">Cancellation</a>
            {LEGAL_LINKS.map((item) => (
              <button
                key={item.doc}
                type="button"
                onClick={() => onOpenLegal(item.doc)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  color: 'var(--muted)',
                  cursor: 'pointer',
                  fontSize: '0.82rem',
                  textDecoration: 'underline',
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
