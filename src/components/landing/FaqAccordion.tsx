import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { LegalDocType } from '../LegalPages';

interface FaqAccordionProps {
  onOpenLegal: (doc: LegalDocType) => void;
}

export const LANDING_FAQS: Array<{ id: string; q: string; a: string; hasDisclaimerLink?: boolean }> = [
  {
    id: 'faq-trial',
    q: 'Do I need a credit card or autopay mandate for the 30-day free trial?',
    a: 'No. Your 1-month (30-day) Free Pro Trial starts immediately with zero card or autopay details. After Day 30, if you do not upgrade, your account gracefully moves to the ₹0 Free plan.',
  },
  {
    id: 'faq-manual',
    q: 'Does TradeDiary Pro support CSV uploads or external account auto-sync?',
    a: 'No. TradeDiary Pro is intentionally manual-only via Quick Entry (< 15 seconds) and the Full Trade Form. That guarantees 100% credential privacy, zero broken imports, and mindful trade review discipline.',
  },
  {
    id: 'faq-segments',
    q: 'Which Indian market segments are supported?',
    a: 'You can track Equity Intraday, Equity Delivery (Swing), F&O Futures & Options (including multi-leg Option Spreads), Commodity, and Currency trades with segment-aware Indian statutory charges.',
  },
  {
    id: 'faq-coupon',
    q: 'How does the LAUNCH20 coupon work?',
    a: 'Applying code LAUNCH20 gives 20% off Pro plans — bringing Quarterly from ₹399 down to ₹319 (3 months) and Yearly from ₹1,499 down to ₹1,199 (1 year).',
  },
  {
    id: 'faq-sebi',
    q: 'Is TradeDiary Pro a SEBI-registered advisor or tax filing portal?',
    a: 'No. TradeDiary Pro is strictly a personal trading journal, ledger, and analytics tool to organize data for review with your Chartered Accountant. It is not a SEBI-registered advisory or ITR filing portal.',
    hasDisclaimerLink: true,
  },
  {
    id: 'faq-retention',
    q: 'What happens to my data after my subscription expires?',
    a: 'Your Pro history remains readable and exportable for a 90-day post-expiry grace window, with clear advance reminders before any scheduled cleanup of Pro-tier data exceeding Free limits.',
  },
  {
    id: 'faq-theme',
    q: 'Does it support both Dark and Light themes on mobile and desktop?',
    a: 'Yes. Every screen, chart, and calculator works cleanly in both Dark and Light themes and adapts smoothly across mobile and desktop screens.',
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
