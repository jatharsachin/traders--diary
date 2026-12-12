import React from 'react';
import { X, Shield, FileText, RefreshCw, Mail, AlertTriangle } from 'lucide-react';

export type LegalDocType = 'privacy' | 'terms' | 'refund' | 'contact' | 'disclaimer';

interface LegalPagesProps {
  activeDoc: LegalDocType | null;
  onClose: () => void;
  onSelectDoc: (doc: LegalDocType) => void;
}

const DOC_META: Record<LegalDocType, { title: string; icon: React.ReactNode }> = {
  privacy: { title: 'Privacy Policy', icon: <Shield size={18} /> },
  terms: { title: 'Terms & Conditions', icon: <FileText size={18} /> },
  refund: { title: 'Cancellation & Refund Policy', icon: <RefreshCw size={18} /> },
  contact: { title: 'Contact & Support', icon: <Mail size={18} /> },
  disclaimer: { title: 'SEBI & Tax Disclaimer', icon: <AlertTriangle size={18} /> },
};

export function LegalPages({ activeDoc, onClose, onSelectDoc }: LegalPagesProps) {
  if (!activeDoc) return null;

  const meta = DOC_META[activeDoc];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(6, 8, 13, 0.78)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={onClose}
    >
      <div
        className="glass-card"
        style={{
          width: 'min(780px, 100%)',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          borderRadius: '16px',
          border: '1px solid var(--border-color)',
          background: 'var(--bg-card)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-color)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, fontSize: '1.05rem' }}>
            <span style={{ color: 'var(--accent-primary)' }}>{meta.icon}</span>
            <span>{meta.title}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal document"
            className="btn-secondary"
            style={{ padding: '6px 10px', display: 'inline-flex', alignItems: 'center' }}
          >
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            padding: '10px 20px',
            borderBottom: '1px solid var(--border-color)',
            background: 'var(--bg-secondary)',
          }}
        >
          {(Object.keys(DOC_META) as LegalDocType[]).map((docKey) => (
            <button
              key={docKey}
              type="button"
              onClick={() => onSelectDoc(docKey)}
              className={activeDoc === docKey ? 'btn-primary' : 'btn-secondary'}
              style={{ fontSize: '0.8rem', padding: '5px 10px' }}
            >
              {DOC_META[docKey].title}
            </button>
          ))}
        </div>

        <div
          style={{
            padding: '20px',
            overflowY: 'auto',
            fontSize: '0.92rem',
            lineHeight: 1.65,
            color: 'var(--text-primary)',
          }}
        >
          {activeDoc === 'privacy' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p><strong>Effective Date:</strong> December 2026</p>
              <p>
                TradeDiary Pro (&ldquo;we&rdquo;, &ldquo;our&rdquo;) respects your privacy. This policy explains what
                information we collect, how it is stored, and how we protect your trading journal data.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>1. Data We Collect</h4>
              <p>
                We collect your account registration details (name, email address, optional phone number) for
                authentication, along with the trade logs, notes, ledger entries, and settings you choose to store.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>2. Data Ownership &amp; Isolation</h4>
              <p>
                Your trading records belong solely to you. Database Row-Level Security (RLS) isolates each user&apos;s
                records so other users cannot view or modify your data. We never sell or share your personal trading data.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>3. Payments</h4>
              <p>
                Subscription payments are processed via Razorpay. We do not store card numbers, UPI PINs, or net-banking
                credentials on our servers.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>4. Export &amp; Deletion</h4>
              <p>
                You can export your complete trading journal in JSON format at any time, even after a paid subscription
                expires. To request account deletion, contact our support email listed under Contact &amp; Support.
              </p>
            </div>
          )}

          {activeDoc === 'terms' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p><strong>Effective Date:</strong> December 2026</p>
              <p>
                By creating an account or using TradeDiary Pro, you agree to these Terms &amp; Conditions.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>1. Nature of Service</h4>
              <p>
                TradeDiary Pro is a personal trading journal, analytics, and record-keeping software tool. It does not
                execute broker orders, provide investment tips, or offer SEBI-registered advisory services.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>2. Accounts &amp; Fair Use</h4>
              <p>
                You are responsible for maintaining the confidentiality of your login credentials and for the accuracy
                of trade data and manual prices entered into your journal.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>3. Subscriptions &amp; Access</h4>
              <p>
                New accounts receive a 14-day Pro trial. After the trial, you may continue on the Free plan or upgrade
                to Pro. If a Pro subscription expires, your existing data remains safe and readable/exportable.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>4. Limitation of Liability</h4>
              <p>
                Taxation estimates, brokerage calculations, and analytics are provided for planning and educational
                purposes only. Always verify figures with a qualified Chartered Accountant before filing returns.
              </p>
            </div>
          )}

          {activeDoc === 'refund' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p><strong>Effective Date:</strong> December 2026</p>
              <h4 style={{ margin: '8px 0 0' }}>1. 14-Day Free Trial</h4>
              <p>
                Every new user gets a full 14-day Pro trial before any payment is required, allowing you to evaluate all
                features risk-free.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>2. Cancellation</h4>
              <p>
                You may cancel your recurring subscription at any time before the next billing date. Access to Pro
                features continues until the end of the current paid period, after which your account moves to the Free
                plan without deleting your historical data.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>3. Refund Eligibility</h4>
              <p>
                If you were charged due to a duplicate payment, technical billing error, or within 7 days of a first-time
                annual upgrade where Pro features were not substantially used, contact support with your payment ID for
                review. Approved refunds are processed back to the original payment method within 5–7 business days.
              </p>
            </div>
          )}

          {activeDoc === 'contact' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h4 style={{ margin: '4px 0 0' }}>Customer Support &amp; Grievance Contact</h4>
              <p>
                For billing inquiries, refund requests, data export assistance, or technical support, please reach out:
              </p>
              <ul style={{ paddingLeft: '20px', margin: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <li><strong>Product:</strong> TradeDiary Pro</li>
                <li><strong>Support Email:</strong> support@tradediarypro.in</li>
                <li><strong>Support Hours:</strong> Monday to Saturday, 10:00 AM – 6:00 PM IST</li>
                <li><strong>Typical Response Time:</strong> Within 24–48 business hours</li>
              </ul>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                When writing about a payment or subscription issue, please include your registered email address and
                Razorpay payment reference ID.
              </p>
            </div>
          )}

          {activeDoc === 'disclaimer' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h4 style={{ margin: '4px 0 0' }}>Trading Risk &amp; Tax Disclaimer</h4>
              <p>
                <strong>No Investment Advice:</strong> TradeDiary Pro is strictly a journaling, analytics, and
                record-keeping application. Nothing inside this software constitutes buy/sell recommendations, tips,
                research reports, or SEBI-registered investment advisory.
              </p>
              <p>
                <strong>Market Risk:</strong> Trading in Equities, Futures &amp; Options (F&amp;O), Commodities, and
                Currencies involves substantial risk of capital loss. Past performance recorded in your journal does
                not guarantee future returns.
              </p>
              <p>
                <strong>Tax &amp; Brokerage Estimates:</strong> All STT, stamp duty, exchange transaction charges, GST,
                capital gains, and income tax figures shown in TradeDiary Pro are estimates for personal planning only.
                Consult a qualified Chartered Accountant (CA) before making tax filings or financial decisions.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
