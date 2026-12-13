import { ArrowRight, BookOpen, BookmarkCheck, NotebookPen, Repeat2 } from 'lucide-react';

interface HeroSectionProps {
  onGetStarted: (mode?: 'signin' | 'signup') => void;
}

const review = [
  { icon: NotebookPen, title: 'My plan', note: 'Wait for a breakout and a retest of the morning range.' },
  { icon: BookmarkCheck, title: 'What happened', note: 'I entered on the first move because I was afraid of missing it.' },
  { icon: Repeat2, title: 'Next session', note: 'Set an alert at the range high. Check my entry rules when it fires.' },
];

export function HeroSection({ onGetStarted }: HeroSectionProps) {
  return (
    <section className="tdp-hero-wrap">
      <div className="tdp-container tdp-hero-grid" style={{paddingBlock: 'clamp(44px, 7vw, 108px)'}}>
        <div>
          <div className="tdp-eyebrow">Trading journal for Indian markets</div>
          <h1 className="tdp-h1" style={{marginBlock: 20}}>
            Remember why you took <span className="tdp-hero-accent">every trade.</span>
          </h1>
          <p style={{color: 'var(--muted)', lineHeight: 1.7, maxWidth: '48ch', fontSize: '1.06rem'}}>
            Keep your trades, charts and notes together. Compare setups across broker accounts and see which habits to work on in your next session.
          </p>
          <div style={{display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 28}}>
            <button className="btn btn-primary" onClick={() => onGetStarted('signup')}>Start 30-Day Free Trial <ArrowRight size={16} /></button>
            <a className="btn btn-secondary" href="#tour">Explore the journal</a>
          </div>
          <div className="tdp-pill-row">
            <span className="tdp-pill">No Credit Card Needed</span>
            <span className="tdp-pill">Manual Renewal Only</span>
            <span className="tdp-pill">Equity • F&amp;O • Commodity • Currency</span>
          </div>
        </div>
        <article className="tdp-card" style={{padding: 'clamp(22px, 3vw, 34px)'}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8}}>
            <div className="tdp-eyebrow"><BookOpen size={14} /> Sample journal entry</div>
            <span className="tdp-mono" style={{fontSize: '0.75rem', fontWeight: 700, color: 'var(--profit)'}}>Disciplined</span>
          </div>
          <h2 style={{marginBlock: '16px 20px', fontSize: '1.3rem'}}>NIFTY · Opening range</h2>
          {review.map(({icon: Icon, title, note}) => (
            <div key={title} style={{display: 'flex', gap: 14, marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)'}}>
              <Icon size={18} color="var(--accent)" style={{flexShrink: 0, marginTop: 2}} />
              <div><strong style={{fontSize: '0.94rem'}}>{title}</strong>
                <p style={{color: 'var(--muted)', lineHeight: 1.55, margin: '4px 0 0', fontSize: '0.88rem'}}>{note}</p>
              </div>
            </div>
          ))}
        </article>
      </div>
    </section>
  );
}
