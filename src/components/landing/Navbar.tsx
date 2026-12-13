import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import logoImg from '../../assets/tradediary_logo.webp';
import { ThemeSwitch } from '../ui/ThemeSwitch';

interface NavbarProps {
  onGetStarted: (mode?: 'signin' | 'signup') => void;
  onNavigate?: (path: string) => void;
}

interface NavItem {
  label: string;
  path: string;
  sectionId?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Tour', path: '/', sectionId: 'tour' },
  { label: 'Features', path: '/features', sectionId: 'features' },
  { label: 'Pricing', path: '/pricing', sectionId: 'pricing' },
  { label: 'About', path: '/about' },
  { label: 'FAQ', path: '/faq', sectionId: 'faq' },
  { label: 'Contact', path: '/contact' },
];

export function Navbar({ onGetStarted, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname.replace(/\/+$/, '') || '/';

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, item: NavItem) => {
    e.preventDefault();
    setMobileOpen(false);

    if (currentPath === '/' && item.sectionId) {
      const el = document.getElementById(item.sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }

    if (onNavigate) {
      onNavigate(item.path);
    } else {
      navigate(item.path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBrandClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMobileOpen(false);
    if (currentPath === '/') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (onNavigate) {
      onNavigate('/');
    } else {
      navigate('/');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <header className="tdp-header">
      <div
        className="tdp-container"
        style={{
          paddingBlock: '11px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px',
        }}
      >
        <a
          href="/"
          onClick={handleBrandClick}
          style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none', color: 'var(--text)', flexShrink: 0 }}
        >
          <img src={logoImg} alt="TradeDiary Pro" style={{ width: '32px', height: '32px', borderRadius: '8px' }} />
          <span style={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '-0.02em' }}>TradeDiary Pro</span>
        </a>

        <nav aria-label="Landing navigation" className="tdp-nav-links">
          {NAV_ITEMS.map((item) => {
            const isActive = item.path !== '/' && currentPath === item.path;
            return (
              <a
                key={item.label}
                href={item.path}
                onClick={(e) => handleNavClick(e, item)}
                className={`tdp-nav-link ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="tdp-header-desktop-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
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
            style={{ padding: '7px 15px', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            Start 30-Day Trial <ArrowRight size={14} />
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
            gap: '6px',
            borderTop: '1px solid var(--border)',
            paddingTop: '12px',
          }}
        >
          {NAV_ITEMS.map((item) => {
            const isActive = item.path !== '/' && currentPath === item.path;
            return (
              <a
                key={item.label}
                href={item.path}
                className={`tdp-nav-link ${isActive ? 'active' : ''}`}
                style={{ padding: '10px 12px', borderRadius: '10px' }}
                onClick={(e) => handleNavClick(e, item)}
              >
                {item.label}
              </a>
            );
          })}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => { setMobileOpen(false); onGetStarted('signin'); }}
            >
              Log in
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => { setMobileOpen(false); onGetStarted('signup'); }}
            >
              Start 30-Day Trial
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
