import React from 'react';
import { X, Shield, FileText, RefreshCw, Mail, AlertTriangle, Database } from 'lucide-react';

export type LegalDocType = 'privacy' | 'terms' | 'retention' | 'refund' | 'contact' | 'disclaimer';

interface LegalPagesProps {
  activeDoc: LegalDocType | null;
  onClose: () => void;
  onSelectDoc: (doc: LegalDocType) => void;
}

const DOC_META: Record<LegalDocType, { title: string; icon: React.ReactNode }> = {
  privacy: { title: 'Privacy Policy', icon: <Shield size={18} /> },
  terms: { title: 'Terms & Conditions', icon: <FileText size={18} /> },
  retention: { title: 'Data Retention & User Agreement', icon: <Database size={18} /> },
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
                New accounts receive a 1-month (30-day) Pro trial. After the trial, you may continue on the Free plan
                or upgrade to Pro. If a Pro subscription expires, your existing data remains safe, readable, and
                exportable in JSON format.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>4. Limitation of Liability</h4>
              <p>
                Taxation estimates, brokerage calculations, and analytics are provided for planning and educational
                purposes only. Always verify figures with a qualified Chartered Accountant before filing returns.
              </p>
            </div>
          )}

          {activeDoc === 'retention' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p><strong>Effective Date:</strong> December 2026</p>
              <h4 style={{ margin: '4px 0 0' }}>User Data Ownership, Retention &amp; Offboarding Agreement</h4>
              <p>
                This agreement clearly explains how long TradeDiary Pro stores your cloud data when your subscription
                is active, when it expires, or when you leave the platform.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
                  <div style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 700 }}>1. ACTIVE / TRIAL PERIOD</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>Full Cloud Storage</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    During your 30-day free trial or active Quarterly/Yearly Pro plan, all trades, notes, and ledger records stay synced in the cloud.
                  </div>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
                  <div style={{ fontSize: '0.75rem', color: '#f59e0b', fontWeight: 700 }}>2. POST-EXPIRY GRACE WINDOW</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>90 Days Read-Only Retention</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    After leaving or plan expiry, your data remains preserved for 90 days in read-only mode so you can review and download your full JSON backup anytime.
                  </div>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
                  <div style={{ fontSize: '0.75rem', color: '#38bdf8', fontWeight: 700 }}>3. AFTER 90 DAYS INACTIVITY</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>Reminder + Cloud Cleanup</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Email reminders are sent 30 days &amp; 7 days before cleanup. After 90 days of expiry without renewal or login, inactive cloud records may be purged to keep servers fast.
                  </div>
                </div>
              </div>
              <h4 style={{ margin: '8px 0 0' }}>4. Instant Export &amp; Voluntary Deletion</h4>
              <p>
                You can export your complete journal as a local JSON file from <strong>Settings → Data</strong> at any
                time — including during the 90-day grace window. If you request manual account deletion via email, your
                trading records are permanently erased within <strong>7–15 business days</strong> (statutory Razorpay
                payment/tax invoice logs are retained as required by Indian law).
              </p>
            </div>
          )}

          {activeDoc === 'refund' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p><strong>Effective Date:</strong> December 2026</p>
              <h4 style={{ margin: '8px 0 0' }}>1. 1-Month (30-Day) Free Trial</h4>
              <p>
                Every new user gets a full 1-month (30-day) Pro trial before any payment is required, allowing you to
                evaluate all features risk-free.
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <h4 style={{ margin: '4px 0 0' }}>Customer Support, Billing &amp; Grievance Desk</h4>
              <p>
                TradeDiary Pro provides dedicated support for account security (including 2FA recovery), Razorpay
                billing/refund inquiries, data export requests, and technical assistance.
              </p>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '12px',
                }}
              >
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Primary Support Email</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>support@tradediarypro.in</div>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Support Hours (IST)</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>Mon–Sat, 10:00 AM – 6:00 PM</div>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Response SLA</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>Within 24 Business Hours</div>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Grievance Resolution</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>Within 3–5 Business Days</div>
                </div>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0 }}>
                For faster resolution on payment or refund queries, please include your registered email address,
                transaction date, and Razorpay Payment ID.
              </p>
            </div>
          )}

          {activeDoc === 'disclaimer' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h4 style={{ margin: '4px 0 0' }}>SEBI Non-Advisory, Market Risk &amp; Tax Disclaimer</h4>
              <p>
                <strong>1. Not a SEBI-Registered Advisor or Broker:</strong> TradeDiary Pro is strictly a personal
                trading journal, portfolio ledger, and analytical record-keeping software. We are not registered with
                SEBI as an Investment Adviser, Research Analyst, or Stock Broker. Nothing in this software should be
                construed as buy, sell, or hold advice, stock tips, or automated trade execution.
              </p>
              <p>
                <strong>2. High Risk of Capital Loss:</strong> Trading in Equities, Futures &amp; Options (F&amp;O),
                Commodities (MCX), and Currency derivatives carries substantial risk of loss and may not be suitable
                for every individual. Historical P&amp;L and analytics shown in your journal are user-recorded figures
                and do not guarantee future performance.
              </p>
              <p>
                <strong>3. Accuracy of User Entries &amp; Manual Quotes:</strong> P&amp;L, investment valuations, and
                contract note reconciliations depend on the trade logs and manual prices entered by you. Always verify
                critical figures against your official broker contract notes and demat statements.
              </p>
              <p>
                <strong>4. Statutory Tax &amp; Brokerage Estimates:</strong> All STT, exchange transaction fees, stamp
                duty, SEBI charges, GST, STCG/LTCG, F&amp;O turnover, and advance tax figures generated by TradeDiary
                Pro are indicative estimates for planning only. Always consult a qualified Chartered Accountant (CA)
                before filing Income Tax Returns (ITR) or paying advance tax.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
