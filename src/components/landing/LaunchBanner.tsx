import { priceFor,type Quote } from '../../utils/priceQuote';
import { useState } from 'react';
import { Copy, Check, X } from 'lucide-react';

export function LaunchBanner({quote}:{quote:Quote}) {
  const [dismissed, setDismissed] = useState(false);
  const [copied, setCopied] = useState(false);

  if (dismissed) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText('LAUNCH20');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      style={{
        background: 'var(--profit-bg)',
        borderBottom: '1px solid var(--profit-border)',
        padding: '8px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexWrap: 'wrap',
        gap: '10px',
        fontSize: '0.82rem',
        color: 'var(--text)',
      }}
    >
      <span>
        <strong style={{ color: 'var(--profit)' }}>Launch Offer:</strong> Save on TradeDiary Pro with code{' '}
        <code
          className="tdp-mono"
          style={{
            padding: '2px 7px',
            borderRadius: '6px',
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            fontWeight: 700,
          }}
        >
          LAUNCH20
        </code>{' '}
        — Quarterly ₹{priceFor(quote.proQuarterlyInr,quote.coupon)} or Yearly ₹{priceFor(quote.proYearlyInr,quote.coupon).toLocaleString('en-IN')}
      </span>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={handleCopy}
        style={{ fontSize: '0.74rem', padding: '3px 10px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
      >
        {copied ? <Check size={12} color="var(--profit)" /> : <Copy size={12} />}
        <span>{copied ? 'Copied!' : 'Copy Code'}</span>
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss launch offer banner"
        style={{ background: 'transparent', border: 'none', color: 'var(--muted)', cursor: 'pointer', padding: '2px' }}
      >
        <X size={14} />
      </button>
    </div>
  );
}
