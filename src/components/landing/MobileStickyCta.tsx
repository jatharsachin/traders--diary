interface MobileStickyCtaProps {
  visible: boolean;
  onGetStarted: (mode?: 'signin' | 'signup') => void;
}

export function MobileStickyCta({ visible, onGetStarted }: MobileStickyCtaProps) {
  if (!visible) return null;

  return (
    <div className="tdp-mobile-sticky">
      <div style={{ fontSize: '0.78rem', lineHeight: 1.25 }}>
        <strong style={{ display: 'block', color: 'var(--text)' }}>30-Day Free Trial</strong>
        <span style={{ color: 'var(--muted)' }}>No Card Required</span>
      </div>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => onGetStarted('signup')}
        style={{ fontSize: '0.82rem', padding: '8px 14px', whiteSpace: 'nowrap' }}
      >
        Start Free
      </button>
    </div>
  );
}
