import { ArrowLeft, AlertTriangle, CheckCircle2, FileText, Lock, Mail, RefreshCw, Shield } from 'lucide-react';
import { BUSINESS_INFO, NON_ADVISORY_DISCLAIMER } from '../config/businessInfo';
import { MarketBackdrop } from './landing/MarketBackdrop';
import { PricingSection } from './landing/PricingSection';
import { FaqAccordion } from './landing/FaqAccordion';
import { QuickInquiryForm } from './landing/QuickInquiryForm';
import { Footer } from './landing/Footer';
import type { LegalDocType } from './LegalPages';
import type { Quote } from '../utils/priceQuote';
import '../styles/landing.css';

export const PUBLIC_ROUTE_PATHS = [
  '/about',
  '/features',
  '/pricing',
  '/contact',
  '/privacy-policy',
  '/terms-and-conditions',
  '/refund-policy',
  '/cancellation-policy',
  '/data-retention-policy',
  '/disclaimer',
  '/faq',
] as const;

export type PublicRoutePath = (typeof PUBLIC_ROUTE_PATHS)[number];

export function isPublicRoutePath(path: string): path is PublicRoutePath {
  return (PUBLIC_ROUTE_PATHS as readonly string[]).includes(path);
}

export function getPublicPageMeta(path: string): { title: string; description: string } {
  switch (path) {
    case '/about':
      return {
        title: 'About TradeDiary Pro | Personal Trading Journal for Indian Traders',
        description: 'Learn how TradeDiary Pro helps Indian retail traders log trades, review charges, and build execution discipline.',
      };
    case '/features':
      return {
        title: 'Features | TradeDiary Pro Trading Journal & Analytics',
        description: 'Explore manual Quick Entry, F&O spread grouping, Indian statutory charge estimates, psychology audit, and A4 PDF reports.',
      };
    case '/pricing':
      return {
        title: 'Pricing | TradeDiary Pro — 30-Day Free Trial, Quarterly & Yearly Pro',
        description: 'Start with a 30-day Free Trial with no card required. Quarterly Pro ₹499 and Yearly Pro ₹1,599 (Save ₹397 / 19.89%).',
      };
    case '/contact':
      return {
        title: 'Contact & Support | TradeDiary Pro',
        description: 'Reach TradeDiary Pro support for account assistance, billing queries, or data export questions.',
      };
    case '/privacy-policy':
      return {
        title: 'Privacy Policy | TradeDiary Pro',
        description: 'How TradeDiary Pro handles account data, user isolation, storage, and privacy.',
      };
    case '/terms-and-conditions':
      return {
        title: 'Terms & Conditions | TradeDiary Pro',
        description: 'Terms governing digital software delivery, 30-day trials, manual renewals, and acceptable use.',
      };
    case '/refund-policy':
      return {
        title: 'Refund Policy | TradeDiary Pro',
        description: 'Digital software refund review process and duplicate payment handling for TradeDiary Pro.',
      };
    case '/cancellation-policy':
      return {
        title: 'Cancellation Policy | TradeDiary Pro',
        description: 'Manual renewal model with no automatic debit and straightforward cancellation terms.',
      };
    case '/data-retention-policy':
      return {
        title: 'Data Retention Policy | TradeDiary Pro',
        description: 'Read-Only Mode after expiry, data ownership, JSON export rights, and deletion requests.',
      };
    case '/disclaimer':
      return {
        title: 'Disclaimer | TradeDiary Pro (Non-Advisory Software)',
        description: 'Important disclaimer: TradeDiary Pro is a personal trading journal and does not provide investment advice or SEBI-regulated services.',
      };
    case '/faq':
      return {
        title: 'Frequently Asked Questions | TradeDiary Pro',
        description: 'Answers about the 30-day free trial, manual trade logging, Indian segments, and data privacy.',
      };
    default:
      return {
        title: 'Page Not Found | TradeDiary Pro',
        description: 'The requested page could not be found on TradeDiary Pro.',
      };
  }
}

interface PublicInfoPagesProps {
  path: string;
  quote: Quote | null;
  onNavigate: (path: string) => void;
  onGetStarted: (mode?: 'signin' | 'signup') => void;
  onOpenLegalModal: (doc: LegalDocType) => void;
}

const LEGAL_TO_PATH: Record<LegalDocType, PublicRoutePath> = {
  privacy: '/privacy-policy',
  terms: '/terms-and-conditions',
  retention: '/data-retention-policy',
  refund: '/refund-policy',
  contact: '/contact',
  disclaimer: '/disclaimer',
};

export function PublicInfoPages({
  path,
  quote,
  onNavigate,
  onGetStarted,
}: PublicInfoPagesProps) {
  const goHome = () => onNavigate('/');
  const openLegal = (doc: LegalDocType) => onNavigate(LEGAL_TO_PATH[doc]);

  return (
    <div className="tdp-landing">
      <MarketBackdrop />
      <div className="tdp-landing-layer">
        <header
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 50,
            backdropFilter: 'blur(14px)',
            background: 'color-mix(in srgb, var(--surface) 84%, transparent)',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div
            className="tdp-container"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              paddingBlock: '12px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={goHome}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem' }}
              >
                <ArrowLeft size={14} />
                <span>Home</span>
              </button>
              <strong style={{ fontSize: '1rem' }}>{BUSINESS_INFO.productName}</strong>
            </div>

            <nav aria-label="Public pages" style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '0.84rem' }}>
              <a href="/about" onClick={(e) => { e.preventDefault(); onNavigate('/about'); }}>About</a>
              <a href="/features" onClick={(e) => { e.preventDefault(); onNavigate('/features'); }}>Features</a>
              <a href="/pricing" onClick={(e) => { e.preventDefault(); onNavigate('/pricing'); }}>Pricing</a>
              <a href="/faq" onClick={(e) => { e.preventDefault(); onNavigate('/faq'); }}>FAQ</a>
              <a href="/contact" onClick={(e) => { e.preventDefault(); onNavigate('/contact'); }}>Contact</a>
            </nav>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => onGetStarted('signin')}>
                Log in
              </button>
              <button type="button" className="btn btn-primary" onClick={() => onGetStarted('signup')}>
                Start 30-Day Trial
              </button>
            </div>
          </div>
        </header>

        <main style={{ minHeight: '65vh', paddingBlock: '42px' }}>
          {path === '/pricing' ? (
            <PricingSection quote={quote} onGetStarted={() => onGetStarted('signup')} />
          ) : path === '/faq' ? (
            <FaqAccordion onOpenLegal={openLegal} />
          ) : path === '/contact' ? (
            <div className="tdp-container" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div className="glass-card" style={{ padding: '24px', borderRadius: '16px' }}>
                <h1 className="lp-h2" style={{ marginBottom: '8px' }}>Contact &amp; Support</h1>
                <p style={{ color: 'var(--muted)', fontSize: '0.92rem', lineHeight: 1.65 }}>
                  Support Hours: {BUSINESS_INFO.supportHours}.<br />
                  Support Email: <strong>{BUSINESS_INFO.supportEmail}</strong><br />
                  Entity: {BUSINESS_INFO.legalEntityName}
                </p>
              </div>
              <QuickInquiryForm onGetStarted={() => onGetStarted('signup')} />
            </div>
          ) : (
            <div className="tdp-container" style={{ maxWidth: '880px' }}>
              <article className="glass-card" style={{ padding: '28px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '16px', lineHeight: 1.7 }}>
                {path === '/about' && (
                  <>
                    <h1 className="lp-h2">About {BUSINESS_INFO.productName}</h1>
                    <p>
                      {BUSINESS_INFO.productName} is a personal trading journal and analytics workspace built for Indian retail traders across Equity, Futures &amp; Options, Commodity, and Currency segments.
                    </p>
                    <p>
                      Instead of relying on scattered spreadsheets, traders log executions manually in seconds and review net realized P&amp;L after statutory charges, behavioral patterns, multi-account performance, and financial-year summaries.
                    </p>
                    <div style={{ padding: '14px', borderRadius: '12px', background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}>
                      <strong>Non-Advisory Notice:</strong> {NON_ADVISORY_DISCLAIMER}
                    </div>
                  </>
                )}

                {path === '/features' && (
                  <>
                    <h1 className="lp-h2">Key Features</h1>
                    <ul style={{ display: 'grid', gap: '10px', paddingLeft: '18px' }}>
                      <li><CheckCircle2 size={15} style={{ display: 'inline', marginRight: '6px', color: 'var(--profit)' }} /> <strong>Manual Quick Entry &amp; Full Trade Form:</strong> Log single trades or hedged option spreads with segment-aware statutory charge estimates.</li>
                      <li><CheckCircle2 size={15} style={{ display: 'inline', marginRight: '6px', color: 'var(--profit)' }} /> <strong>Multi-Account &amp; FY Isolation:</strong> Track separate broker accounts and Indian Financial Years cleanly.</li>
                      <li><CheckCircle2 size={15} style={{ display: 'inline', marginRight: '6px', color: 'var(--profit)' }} /> <strong>Day Book, Calendar &amp; Psychology Audit:</strong> Review daily notes, discipline scores, and recurring execution mistakes.</li>
                      <li><CheckCircle2 size={15} style={{ display: 'inline', marginRight: '6px', color: 'var(--profit)' }} /> <strong>Taxation &amp; A4 PDF Reports:</strong> Estimate STCG/LTCG/F&amp;O turnover categories for CA review and export formatted A4 PDFs or JSON backups.</li>
                    </ul>
                  </>
                )}

                {path === '/privacy-policy' && (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Shield size={20} /><h1 className="lp-h2">Privacy Policy</h1></div>
                    <p><strong>Data Ownership:</strong> You retain 100% ownership of all trade logs, notes, ledger entries, and account settings you enter into {BUSINESS_INFO.productName}.</p>
                    <p><strong>User Isolation:</strong> Cloud records are isolated per authenticated user via PostgreSQL Row Level Security (RLS). No broker passwords or API credentials are requested or stored.</p>
                    <p><strong>Data Export &amp; Deletion:</strong> You can export a full JSON backup at any time and request permanent account deletion via support.</p>
                    <p style={{ color: 'var(--muted)', fontSize: '0.84rem' }}>Controller: {BUSINESS_INFO.legalEntityName} • Address: {BUSINESS_INFO.registeredAddress} • Contact: {BUSINESS_INFO.supportEmail}</p>
                  </>
                )}

                {path === '/terms-and-conditions' && (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><FileText size={20} /><h1 className="lp-h2">Terms &amp; Conditions</h1></div>
                    <p><strong>Digital Software Delivery:</strong> {BUSINESS_INFO.productName} is delivered as a web-based SaaS application. Access activates digitally upon registration (30-day Free Trial) or verified payment.</p>
                    <p><strong>Trial &amp; Manual Renewal:</strong> Eligible new accounts receive one 30-day Free Trial with no card required and no automatic debit. Paid plans (Quarterly Pro 3 months, Yearly Pro 12 months) renew manually.</p>
                    <p><strong>Disclaimer:</strong> {NON_ADVISORY_DISCLAIMER}</p>
                    <p style={{ color: 'var(--muted)', fontSize: '0.84rem' }}>Governing Jurisdiction: {BUSINESS_INFO.jurisdictionCity} • Entity: {BUSINESS_INFO.legalEntityName}</p>
                  </>
                )}

                {path === '/refund-policy' && (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><RefreshCw size={20} /><h1 className="lp-h2">Refund Policy</h1></div>
                    <p><strong>Manual Review &amp; Duplicate Payments:</strong> Because {BUSINESS_INFO.productName} offers a full-featured 30-day Free Trial before purchase, subscription fees are generally non-refundable once active validity begins, except in verified cases of duplicate charges or technical billing errors.</p>
                    <p><strong>How to Request:</strong> Submit your registered email and Payment/Order ID via <a href="/contact" onClick={(e) => { e.preventDefault(); onNavigate('/contact'); }}>Contact &amp; Support</a> ({BUSINESS_INFO.supportEmail}).</p>
                  </>
                )}

                {path === '/cancellation-policy' && (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><RefreshCw size={20} /><h1 className="lp-h2">Cancellation Policy</h1></div>
                    <p><strong>No Auto-Debit:</strong> {BUSINESS_INFO.productName} uses manual one-time payments only—there are no automatic recurring charges or UPI mandates to cancel.</p>
                    <p><strong>After Expiry:</strong> Simply choose not to renew when your period ends; your account automatically switches to Read-Only Mode with all historical records preserved.</p>
                  </>
                )}

                {path === '/data-retention-policy' && (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Lock size={20} /><h1 className="lp-h2">Data Retention Policy</h1></div>
                    <p><strong>Never Deleted on Expiry:</strong> When a trial or paid subscription expires, your trading records, journal notes, and ledger history are never deleted. Your account moves to Read-Only Mode so you can continue viewing and exporting your data.</p>
                    <p><strong>Account Deletion:</strong> You may request complete account and cloud record deletion at any time via support ({BUSINESS_INFO.supportEmail}).</p>
                  </>
                )}

                {path === '/disclaimer' && (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><AlertTriangle size={20} color="var(--warning)" /><h1 className="lp-h2">Disclaimer</h1></div>
                    <p>{NON_ADVISORY_DISCLAIMER}</p>
                    <p><strong>Statutory &amp; Tax Estimates:</strong> Brokerage, STT, stamp duty, GST, and income tax figures displayed in the app are informational estimates only. Always verify official broker contract notes and consult a qualified Chartered Accountant before filing returns.</p>
                  </>
                )}

                {!isPublicRoutePath(path) && (
                  <>
                    <h1 className="lp-h2">404 — Page Not Found</h1>
                    <p style={{ color: 'var(--muted)' }}>
                      The page <code>{path}</code> does not exist or may have moved.
                    </p>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-primary" onClick={goHome}>
                        Back to Home
                      </button>
                      <button type="button" className="btn btn-secondary" onClick={() => onNavigate('/pricing')}>
                        View Pricing
                      </button>
                    </div>
                  </>
                )}

                <div style={{ marginTop: '12px', paddingTop: '14px', borderTop: '1px solid var(--border)', display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '0.8rem', color: 'var(--muted)' }}>
                  <Mail size={14} />
                  <span>Questions? Visit <a href="/contact" onClick={(e) => { e.preventDefault(); onNavigate('/contact'); }}>Contact &amp; Support</a></span>
                </div>
              </article>
            </div>
          )}
        </main>

        <Footer onOpenLegal={openLegal} />
      </div>
    </div>
  );
}
