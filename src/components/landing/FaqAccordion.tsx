import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { LegalDocType } from '../LegalPages';

interface FaqAccordionProps {
  onOpenLegal: (doc: LegalDocType) => void;
}

export const LANDING_FAQS: Array<{ id: string; q: string; a: string; hasDisclaimerLink?: boolean }> = [
  {
    id: 'faq-trial',
    q: 'Do I need a credit card or autopay mandate for the free trial?',
    a: 'No. Trial availability and duration are shown under Pricing. You can still view and export your records after expiry.',
  },
  {
    id: 'faq-manual',
    q: 'How are trades entered in TradeDiary Pro?',
    a: 'Trades are entered manually via Quick Entry (under 15 seconds) or the full trade form. No brokerage credentials or external account logins are ever required.',
  },
  {
    id: 'faq-segments',
    q: 'Which Indian market segments are supported?',
    a: 'You can track Equity Intraday, Equity Delivery (Swing), F&O Futures & Options (including multi-leg Option Spreads), Commodity, and Currency trades with segment-aware Indian statutory charges.',
  },
  {
    id: 'faq-coupon',
    q: 'How do coupons work?',
    a: 'Enter your code at checkout. The current discount and final price are shown before payment.',
  },
  {
    id: 'faq-sebi',
    q: 'Is TradeDiary Pro a SEBI-registered advisor or tax filing portal?',
    a: 'No. TradeDiary Pro is strictly a personal trading journal, ledger, and analytics tool to organize data for review with your Chartered Accountant. It is not a SEBI-registered advisory or ITR filing portal.',
    hasDisclaimerLink: true,
  },
  {
    id: 'faq-retention',
    q: 'What happens to my data after my trial or subscription expires?',
    a: 'Your account switches to Read-Only Mode so existing trades, notes, and ledgers stay viewable and JSON-exportable (90 days after trial expiry; up to 1 year after Pro expiry). Nothing is deleted automatically upon expiry.',
  },
  {
    id: 'faq-renewal',
    q: 'How do renewals and cancellations work?',
    a: 'TradeDiary Pro uses manual one-time payments only—there is no automatic debit or UPI autopay. If you renew early during an active trial or plan, remaining days are preserved.',
  },
  {
    id: 'faq-theme',
    q: 'Does it support both Dark and Light themes on mobile and desktop?',
    a: 'Yes. The journal works in both Dark and Light themes and adapts smoothly across mobile and desktop screens.',
  },
];

export function FaqAccordion({ onOpenLegal }: FaqAccordionProps) {
  const [openId, setOpenId] = useState<string | null>('faq-trial');

  return (
    <section id="faq" className="tdp-container" style={{ maxWidth: '840px', paddingBottom: '60px' }}>
      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <div className="tdp-eyebrow" style={{ marginBottom: '10px' }}>FAQ</div>
        <h2 className="tdp-h2">Frequently Asked Questions</h2>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {LANDING_FAQS.map((item) => {
          const isOpen = openId === item.id;
          const panelId = `${item.id}-panel`;
          return (
            <div key={item.id} className="tdp-card" style={{ borderRadius: '12px', overflow: 'hidden' }}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenId(isOpen ? null : item.id)}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text)',
                  padding: '15px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  textAlign: 'left',
                  fontWeight: 600,
                  fontSize: '0.94rem',
                  cursor: 'pointer',
                }}
              >
                <span>{item.q}</span>
                <ChevronDown
                  size={17}
                  style={{
                    flexShrink: 0,
                    transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 200ms ease',
                  }}
                />
              </button>

              <div id={panelId} className={`tdp-faq-panel ${isOpen ? 'open' : ''}`}>
                <div className="tdp-faq-inner">
                  <div style={{ padding: '0 18px 15px', fontSize: '0.89rem', color: 'var(--muted)', lineHeight: 1.6 }}>
                    {item.a}{' '}
                    {item.hasDisclaimerLink && (
                      <button
                        type="button"
                        onClick={() => onOpenLegal('disclaimer')}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          color: 'var(--accent)',
                          textDecoration: 'underline',
                          cursor: 'pointer',
                          fontSize: '0.89rem',
                        }}
                      >
                        Read SEBI &amp; Tax Disclaimer
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
