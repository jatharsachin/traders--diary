import { useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import logoImg from '../../assets/tradediary_logo.webp';
import { ThemeSwitch } from '../ui/ThemeSwitch';

interface NavbarProps {
  onGetStarted: (mode?: 'signin' | 'signup') => void;
}

export function Navbar({ onGetStarted }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="tdp-header">
      <div
        className="tdp-container"
        style={{
          paddingBlock: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
        }}
      >
        <a
          href="#"
          style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none', color: 'var(--text)' }}
        >
          <img src={logoImg} alt="TradeDiary Pro" style={{ width: '32px', height: '32px', borderRadius: '8px' }} />
          <span style={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '-0.02em' }}>TradeDiary Pro</span>
        </a>

        <nav aria-label="Landing navigation" className="tdp-nav-links">
          <a href="#tour" className="tdp-nav-link">Tour</a>
          <a href="#calculator" className="tdp-nav-link">Calculator</a>
          <a href="#pricing" className="tdp-nav-link">Pricing</a>
          <a href="#faq" className="tdp-nav-link">FAQ</a>
        </nav>

        <div className="tdp-header-desktop-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <ThemeSwitch />
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onGetStarted('signin')}
            style={{ padding: '7px 14px', fontSize: '0.85rem' }}
          >
            Log in
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onGetStarted('signup')}
            style={{ padding: '7px 14px', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            Start 30-Day Free Trial <ArrowRight size={14} />
          </button>
        </div>

        <div className="tdp-mobile-menu-btn" style={{ alignItems: 'center', gap: '8px' }}>
          <ThemeSwitch />
          <button
            type="button"
            className="btn btn-secondary"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            style={{ padding: '6px 9px' }}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          className="tdp-container"
          style={{
            paddingBottom: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            borderTop: '1px solid var(--border)',
            paddingTop: '12px',
          }}
        >
          <a href="#tour" className="tdp-nav-link" onClick={() => setMobileOpen(false)}>Tour</a>
          <a href="#calculator" className="tdp-nav-link" onClick={() => setMobileOpen(false)}>Calculator</a>
          <a href="#pricing" className="tdp-nav-link" onClick={() => setMobileOpen(false)}>Pricing</a>
          <a href="#faq" className="tdp-nav-link" onClick={() => setMobileOpen(false)}>FAQ</a>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '4px' }}>
            <button type="button" className="btn btn-secondary" onClick={() => onGetStarted('signin')}>Log in</button>
            <button type="button" className="btn btn-primary" onClick={() => onGetStarted('signup')}>Start Free Trial</button>
          </div>
        </div>
      )}
    </header>
  );
}
