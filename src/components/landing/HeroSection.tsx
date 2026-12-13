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
          <h1 className="tdp-h1" style={{marginBlock: 20}}>Remember why you took every trade.</h1>
          <p style={{color: 'var(--muted)', lineHeight: 1.7, maxWidth: '48ch', fontSize: '1.06rem'}}>
            Keep your trades, charts and notes together. Compare setups across broker accounts and see which habits to work on in your next session.
          </p>
          <div style={{display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 28}}>
            <button className="btn btn-primary" onClick={() => onGetStarted('signup')}>Start free <ArrowRight size={16} /></button>
            <a className="btn btn-secondary" href="#tour">Explore the journal</a>
          </div>
        </div>
        <article className="tdp-card" style={{padding: 'clamp(20px, 3vw, 36px)'}}>
          <div className="tdp-eyebrow"><BookOpen size={15} /> Sample journal entry</div>
          <h2 style={{marginBlock: '16px 20px'}}>NIFTY · Opening range</h2>
          {review.map(({icon: Icon, title, note}) => (
            <div key={title} style={{display: 'flex', gap: 14, marginTop: 18}}>
              <Icon size={19} color="var(--accent)" style={{flexShrink: 0}} />
              <div><strong>{title}</strong>
                <p style={{color: 'var(--muted)', lineHeight: 1.55, margin: '4px 0 0'}}>{note}</p>
              </div>
            </div>
          ))}
        </article>
      </div>
    </section>
  );
}
