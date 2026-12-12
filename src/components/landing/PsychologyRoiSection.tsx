import {priceFor, type Quote} from '../../utils/priceQuote';
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { formatINR } from '../../utils/formatINR';

export function PsychologyRoiSection({quote}:{quote:Quote|null}) {
  const [avgStopLoss, setAvgStopLoss] = useState(2000);
  const [impulsiveTrades, setImpulsiveTrades] = useState(3);
  const [comparisonView, setComparisonView] = useState<'pro' | 'excel'>('pro');

  const monthlyLeak = avgStopLoss * impulsiveTrades;
  const yearlyCostWithCoupon = quote ? priceFor(quote.proYearlyInr,quote.coupon) : 0;
  const monthlyEquivalent = Math.round(yearlyCostWithCoupon / 12);

  return (
    <section className="tdp-container" style={{ paddingBottom: '58px' }}>
      <div className="tdp-two-col">
        {/* Part A: Psychology Leak Slider */}
        <div className="tdp-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <div className="tdp-eyebrow" style={{ marginBottom: '10px' }}>THE COST OF ONE MISTAKE</div>
            <h3 style={{ margin: 0, fontSize: '1.28rem', fontWeight: 800, color: 'var(--text)' }}>
              Psychology Leak Estimator
            </h3>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '6px' }}>
              <span style={{ color: 'var(--muted)' }}>Avg Stop-Loss per Trade</span>
              <strong className="tdp-mono" style={{ color: 'var(--text)' }}>{formatINR(avgStopLoss)}</strong>
            </div>
            <input
              type="range"
              min={500}
              max={15000}
              step={500}
              value={avgStopLoss}
              onChange={(e) => setAvgStopLoss(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent)' }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '6px' }}>
              <span style={{ color: 'var(--muted)' }}>Avoidable Rule-Break Trades / Month</span>
              <strong className="tdp-mono" style={{ color: 'var(--text)' }}>{impulsiveTrades} trades</strong>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={impulsiveTrades}
              onChange={(e) => setImpulsiveTrades(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent)' }}
            />
          </div>

          <div
            className="tdp-form-2col"
            style={{
              padding: '14px',
              borderRadius: '12px',
              background: 'var(--surface-elevated)',
              border: '1px solid var(--border)',
            }}
          >
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>EST. MONTHLY MISTAKE COST</div>
              <div className="tdp-mono" style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--loss)' }}>
                {formatINR(monthlyLeak)}/mo
              </div>
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>TRADEDIARY PRO</div>
              <div className="tdp-mono" style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--profit)' }}>
                {quote ? formatINR(monthlyEquivalent) + '/mo' : 'See pricing'}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>{quote && formatINR(yearlyCostWithCoupon) + '/yr billed annually'}</div>
            </div>
          </div>

          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)' }}>
            Avoiding even a fraction of one impulsive trade pays for an entire year of structured journaling.
          </p>
        </div>

        {/* Part B: Old Way (Spreadsheets) vs TradeDiary Pro */}
        <div className="tdp-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '1.22rem', fontWeight: 800, color: 'var(--text)' }}>
              Spreadsheets vs. TradeDiary Pro
            </h3>
            <div style={{ display: 'inline-flex', padding: '3px', borderRadius: '8px', background: 'var(--surface-elevated)', border: '1px solid var(--border)', gap: '4px' }}>
              <button
                type="button"
                onClick={() => setComparisonView('excel')}
                className={comparisonView === 'excel' ? 'btn btn-primary' : 'btn btn-secondary'}
                style={{ fontSize: '0.74rem', padding: '4px 10px', border: 'none' }}
              >
                Old Way (Excel)
              </button>
              <button
                type="button"
                onClick={() => setComparisonView('pro')}
                className={comparisonView === 'pro' ? 'btn btn-primary' : 'btn btn-secondary'}
                style={{ fontSize: '0.74rem', padding: '4px 10px', border: 'none' }}
              >
                TradeDiary Pro
              </button>
            </div>
          </div>

          {comparisonView === 'excel' ? (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.9rem' }}>
              {[
                'Broken VLOOKUPs and manual copy-paste errors across sheets',
                'Gross P&L looks green while hidden STT, GST & stamp duty eat returns',
                'No emotion or mistake tagging to spot FOMO & revenge leaks',
                'Messy April–March FY tax reconciliation at year-end',
              ].map((item) => (
                <li key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', color: 'var(--muted)' }}>
                  <X size={16} color="var(--loss)" style={{ marginTop: '3px', flexShrink: 0 }} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.9rem' }}>
              {[
                'Structured 15-second Quick Entry & Full Trade Form with hedged spread grouping',
                'Automatic Indian statutory charges math across Equity, F&O, Commodity & Currency',
                'Emotion & mistake leakage analytics tied directly to rupee P&L',
                'FY (April–March) ledger & turnover summaries ready for your CA',
              ].map((item) => (
                <li key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', color: 'var(--text)' }}>
                  <Check size={16} color="var(--profit)" style={{ marginTop: '3px', flexShrink: 0 }} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
