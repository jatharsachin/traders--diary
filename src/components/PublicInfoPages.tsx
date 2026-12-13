import { useEffect, useState } from 'react';
import { ArrowLeft, AlertTriangle, CheckCircle2, FileText, Lock, Mail, RefreshCw, Shield } from 'lucide-react';
import { BUSINESS_INFO, NON_ADVISORY_DISCLAIMER } from '../config/businessInfo';
import { MarketBackdrop } from './landing/MarketBackdrop';
import { Navbar } from './landing/Navbar';
import { PricingSection } from './landing/PricingSection';
import { FaqAccordion } from './landing/FaqAccordion';
import { QuickInquiryForm } from './landing/QuickInquiryForm';
import { Footer } from './landing/Footer';
import type { LegalDocType } from './LegalPages';
import { getQuote, type Quote } from '../utils/priceQuote';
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
        description: 'Compare current pricing, trial eligibility and manual renewal options.',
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
  onNavigate: (path: string) => void;
  onGetStarted: (mode?: 'signin' | 'signup') => void;
}

export const LEGAL_TO_PATH: Record<LegalDocType, PublicRoutePath> = {
  privacy: '/privacy-policy',
  terms: '/terms-and-conditions',
  retention: '/data-retention-policy',
  refund: '/refund-policy',
  contact: '/contact',
  disclaimer: '/disclaimer',
};

export function PublicInfoPages({
  path,
  onNavigate,
  onGetStarted,
}: PublicInfoPagesProps) {
  const [quote, setQuote] = useState<Quote | null>(null);
  useEffect(() => {
    if (path !== '/pricing') return;
    let active = true;
    getQuote().then(q => { if (active) setQuote(q); }).catch(() => { if (active) setQuote(null); });
    return () => { active = false; };
  }, [path]);
  const goHome = () => onNavigate('/');
  const openLegal = (doc: LegalDocType) => onNavigate(LEGAL_TO_PATH[doc]);

  return (
    <div className="tdp-landing">
      <MarketBackdrop />
      <div className="tdp-landing-layer">
        <Navbar onGetStarted={onGetStarted} onNavigate={onNavigate} />

        <main style={{ minHeight: '65vh', paddingBlock: 'clamp(28px, 4vw, 48px)' }}>
          <div
            className="tdp-container"
            style={{
              marginBottom: '18px',
              maxWidth: path === '/pricing' || path === '/faq' || path === '/contact' ? undefined : '880px',
            }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              onClick={goHome}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', padding: '6px 14px' }}
            >
              <ArrowLeft size={14} />
              <span>Back to Home</span>
            </button>
          </div>
          {path === '/pricing' ? (
            <PricingSection quote={quote} onGetStarted={() => onGetStarted('signup')} />
          ) : path === '/faq' ? (
            <FaqAccordion onOpenLegal={openLegal} />
          ) : path === '/contact' ? (
            <div className="tdp-container" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div className="glass-card" style={{ padding: '24px', borderRadius: '16px' }}>
                <h1 className="tdp-h2" style={{ marginBottom: '8px' }}>Contact &amp; Support</h1>
                <p style={{ color: 'var(--muted)', fontSize: '0.92rem', lineHeight: 1.65 }}>
                  Use the inquiry form below for help with your account or subscription.
                </p>
              </div>
              <QuickInquiryForm onGetStarted={() => onGetStarted('signup')} />
            </div>
          ) : (
            <div className="tdp-container" style={{ maxWidth: '880px' }}>
              <article className="tdp-doc-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px', lineHeight: 1.75 }}>
                {path === '/about' && (
                  <>
                    <h1 className="tdp-h2">About {BUSINESS_INFO.productName}</h1>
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
                    <h1 className="tdp-h2">Key Features</h1>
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Shield size={20} /><h1 className="tdp-h2">Privacy Policy</h1></div>
                    <p><strong>1. Information Collected:</strong> We collect account details required for authentication (name, email) along with the trading logs, journal notes, ledger entries, and settings you voluntarily enter.</p>
                    <p><strong>2. Data Ownership &amp; Isolation:</strong> You retain 100% ownership of your trading records. Cloud records are isolated per authenticated user via PostgreSQL Row-Level Security (RLS). We never sell your personal records or ask for broker login passwords.</p>
                    <p><strong>3. Payments:</strong> When enabled, payments are processed securely via Razorpay in INR. TradeDiary Pro never stores card numbers, UPI PINs, or net-banking passwords.</p>
                    <p><strong>4. Export &amp; Account Deletion:</strong> You can export a full JSON backup at any time, or submit an account deletion request via <a href="/contact" onClick={(e) => { e.preventDefault(); onNavigate('/contact'); }}>Contact &amp; Support</a>.</p>
                    <p style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>Operator: {BUSINESS_INFO.legalEntityName} • Location: {BUSINESS_INFO.jurisdictionCity} • GSTIN: {BUSINESS_INFO.gstin}</p>
                  </>
                )}

                {path === '/terms-and-conditions' && (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><FileText size={20} /><h1 className="tdp-h2">Terms &amp; Conditions</h1></div>
                    <p><strong>1. Digital Software Delivery:</strong> {BUSINESS_INFO.productName} is delivered online as a web-based SaaS application. Access activates digitally upon registration or verified payment.</p>
                    <p><strong>2. Plans, Trial &amp; Manual Renewal:</strong> Eligible new accounts receive one 30-day Free Trial with no card required and no automatic debit. Paid plans (Quarterly Pro ₹499 / 3 calendar months; Yearly Pro ₹1,599 / 12 calendar months) renew manually only.</p>
                    <p><strong>3. Expiry &amp; Data Retention:</strong> After expiry, accounts enter Read-Only Mode while historical records remain viewable and exportable (90 days for expired trials; up to 1 year for expired Pro plans).</p>
                    <p><strong>4. Non-Advisory Disclaimer:</strong> {NON_ADVISORY_DISCLAIMER}</p>
                    <p style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>Governing Jurisdiction: {BUSINESS_INFO.jurisdictionCity} • Operator: {BUSINESS_INFO.legalEntityName}</p>
                  </>
                )}

                {path === '/refund-policy' && (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><RefreshCw size={20} /><h1 className="tdp-h2">Refund Policy</h1></div>
                    <p><strong>1. 30-Day Free Trial:</strong> Every eligible account starts with a full 30-day Free Trial with no card required so you can evaluate all features before paying.</p>
                    <p><strong>2. Refund Eligibility &amp; Duplicate Payments:</strong> Once paid software validity activates, subscription fees are generally non-refundable, except in verified cases of duplicate payments or technical billing errors.</p>
                    <p><strong>3. Request Process &amp; Timeline:</strong> Submit your registered email, transaction date, and Payment/Order ID via <a href="/contact" onClick={(e) => { e.preventDefault(); onNavigate('/contact'); }}>Contact &amp; Support</a>. Verified refunds are processed back to the original payment method within standard Razorpay/bank timelines (5–7 business days).</p>
                  </>
                )}

                {path === '/cancellation-policy' && (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><RefreshCw size={20} /><h1 className="tdp-h2">Cancellation Policy</h1></div>
                    <p><strong>1. Zero Auto-Debit / No Recurring Mandate:</strong> {BUSINESS_INFO.productName} uses manual one-time payments only—there are no automatic recurring charges or UPI autopay mandates to cancel.</p>
                    <p><strong>2. Ending a Subscription:</strong> Simply choose not to renew when your Quarterly (3-month) or Yearly (12-month) period ends. Access continues until the expiry date and then moves to Read-Only Mode with your records preserved per the Data Retention Policy.</p>
                  </>
                )}

                {path === '/data-retention-policy' && (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><Lock size={20} /><h1 className="tdp-h2">Data Retention Policy</h1></div>
                    <p><strong>Free Trial Mode (90 Days):</strong> After your 30-day Free Trial expires without upgrading, your account switches to Read-Only Mode and your cloud trading records, journal notes, and ledger history are retained for <strong>90 days</strong> from trial expiry so you can view and export them.</p>
                    <p><strong>Pro Plan Mode (Up to 1 Year):</strong> After a paid Quarterly Pro or Yearly Pro subscription expires, your account switches to Read-Only Mode and your cloud trading records, journal notes, and ledger history are retained for <strong>up to 1 year (365 days)</strong> from subscription expiry so you can view, export, or renew anytime.</p>
                    <p><strong>Export &amp; Account Deletion:</strong> You can download a full JSON backup at any time during the retention period, or request complete account and cloud record deletion via support.</p>
                  </>
                )}

                {path === '/disclaimer' && (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><AlertTriangle size={20} color="var(--warning)" /><h1 className="tdp-h2">Disclaimer</h1></div>
                    <p>{NON_ADVISORY_DISCLAIMER}</p>
                    <p><strong>Statutory &amp; Tax Estimates:</strong> Brokerage, STT, stamp duty, GST, and income tax figures displayed in the app are informational estimates only. Always verify official broker contract notes and consult a qualified Chartered Accountant before filing returns.</p>
                  </>
                )}

                {!isPublicRoutePath(path) && (
                  <>
                    <h1 className="tdp-h2">404 — Page Not Found</h1>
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
