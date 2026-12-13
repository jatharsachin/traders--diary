import React from 'react';
import { X, Shield, FileText, RefreshCw, Mail, AlertTriangle, Database } from 'lucide-react';
import { BUSINESS_INFO, NON_ADVISORY_DISCLAIMER } from '../config/businessInfo';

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
          width: 'min(94vw, 680px)',
          maxHeight: '90svh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          borderRadius: '16px',
          border: '1px solid var(--border-strong)',
          background: 'var(--surface)',
          color: 'var(--text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text)' }}>
            <span style={{ color: 'var(--accent)' }}>{meta.icon}</span>
            <span>{meta.title}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal document"
            className="btn btn-secondary"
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
            borderBottom: '1px solid var(--border)',
            background: 'var(--surface-elevated)',
          }}
        >
          {(Object.keys(DOC_META) as LegalDocType[]).map((docKey) => (
            <button
              key={docKey}
              type="button"
              onClick={() => onSelectDoc(docKey)}
              className={activeDoc === docKey ? 'btn btn-primary' : 'btn btn-secondary'}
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
            color: 'var(--text)',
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
                Subscription payments (when enabled) are processed securely via Razorpay in INR. We do not store card
                numbers, UPI PINs, or net-banking credentials on our servers.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>4. Export &amp; Deletion</h4>
              <p>
                You can export your complete trading journal in JSON format at any time, including during Read-Only Mode.
                To request permanent account deletion, submit a request via {BUSINESS_INFO.supportEmail}.
              </p>
              <p style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                Operator: {BUSINESS_INFO.legalEntityName} • Jurisdiction: {BUSINESS_INFO.jurisdictionCity}
              </p>
            </div>
          )}

          {activeDoc === 'terms' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p><strong>Effective Date:</strong> December 2026</p>
              <p>
                By creating an account or using TradeDiary Pro, you agree to these Terms &amp; Conditions.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>1. Nature of Service &amp; Digital Delivery</h4>
              <p>
                {NON_ADVISORY_DISCLAIMER}
              </p>
              <h4 style={{ margin: '8px 0 0' }}>2. Accounts &amp; Fair Use</h4>
              <p>
                Access is delivered digitally upon registration or verified payment. You are responsible for maintaining
                the confidentiality of your login credentials and for the accuracy of trade data and manual prices
                entered into your journal.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>3. Subscriptions, Trial &amp; Manual Renewal</h4>
              <p>
                Eligible new accounts receive one 30-day Free Trial with no credit card and no automatic debit. Paid plans
                (Quarterly Pro — 3 calendar months; Yearly Pro — 12 calendar months) renew manually only. After expiry,
                your account switches to Read-Only Mode while historical data remains safe and exportable (90 days for
                expired trials; up to 1 year for expired Pro plans).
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
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--surface-elevated)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--profit)', fontWeight: 700 }}>1. ACTIVE / TRIAL PERIOD</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>Full Cloud Storage</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '4px' }}>
                    During your free trial or active Quarterly/Yearly Pro plan, all trades, notes, and ledger records stay synced in the cloud.
                  </div>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--surface-elevated)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--warning)', fontWeight: 700 }}>2. AFTER EXPIRY (READ-ONLY)</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>90 Days (Trial) / 1 Year (Pro)</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '4px' }}>
                    Expired Trial accounts retain data in Read-Only Mode for 90 days; expired Pro accounts retain data for up to 1 year to view, export, or renew.
                  </div>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--surface-elevated)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--accent)', fontWeight: 700 }}>3. BACKUPS</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>Keep a Local Copy</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '4px' }}>
                    Download a backup regularly. Expiry does not trigger automatic deletion.
                  </div>
                </div>
              </div>
              <h4 style={{ margin: '8px 0 0' }}>4. Instant Export &amp; Voluntary Deletion</h4>
              <p>
                You can export your complete journal as a local JSON file from <strong>Settings → Data</strong> at any
                time. If you request manual account deletion via email, your
                trading records are permanently erased within <strong>7–15 business days</strong> (statutory Razorpay
                payment/tax invoice logs are retained as required by Indian law).
              </p>
            </div>
          )}

          {activeDoc === 'refund' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p><strong>Effective Date:</strong> December 2026</p>
              <h4 style={{ margin: '8px 0 0' }}>1. 30-Day Free Trial</h4>
              <p>
                Every eligible new user receives a full 30-day Free Trial before any payment is required, with no credit
                card and no automatic debit.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>2. Cancellation &amp; Manual Renewal</h4>
              <p>
                TradeDiary Pro uses manual one-time payments only—there are no automatic recurring charges or UPI
                mandates to cancel. Simply choose not to renew when your period ends; access stays active until period
                end and then switches cleanly to Read-Only Mode.
              </p>
              <h4 style={{ margin: '8px 0 0' }}>3. Refund Policy &amp; Duplicate Payments</h4>
              <p>
                Because full evaluation is provided during the 30-day Free Trial, completed subscription purchases are
                generally non-refundable once digital access is activated, except in verified cases of duplicate payment
                or technical billing errors. Submit your registered email and Razorpay Payment/Order ID via{' '}
                {BUSINESS_INFO.supportEmail} for review; approved refunds are processed back to the original payment
                method per standard banking/Razorpay timelines (typically 5–7 business days).
              </p>
            </div>
          )}

          {activeDoc === 'contact' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <h4 style={{ margin: '4px 0 0' }}>Customer Support &amp; Billing Inquiries</h4>
              <p>
                TradeDiary Pro provides support for account access, billing/refund review requests, data export
                questions, and technical assistance.
              </p>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '12px',
                }}
              >
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--surface-elevated)' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Support Channel</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>{BUSINESS_INFO.supportEmail}</div>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--surface-elevated)' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Support Hours (IST)</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>{BUSINESS_INFO.supportHours}</div>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--surface-elevated)' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Operator</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>{BUSINESS_INFO.legalEntityName}</div>
                </div>
                <div style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--surface-elevated)' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Jurisdiction</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>{BUSINESS_INFO.jurisdictionCity}</div>
                </div>
              </div>
              <p style={{ color: 'var(--muted)', fontSize: '0.85rem', margin: 0 }}>
                For payment or refund queries, please include your registered email address, transaction date, and Payment/Order ID.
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
