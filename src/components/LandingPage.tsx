import { MarketBackdrop } from './landing/MarketBackdrop';
import {getQuote, type Quote} from '../utils/priceQuote';
import { useEffect, useState } from 'react';
import { LegalPages, type LegalDocType } from './LegalPages';
import { LaunchBanner } from './landing/LaunchBanner';
import { Navbar } from './landing/Navbar';
import { HeroSection } from './landing/HeroSection';
import { ProductTour } from './landing/ProductTour';
import { QuickEntrySandbox } from './landing/QuickEntrySandbox';
import { BrokerageCalculator } from './landing/BrokerageCalculator';
import { PsychologyRoiSection } from './landing/PsychologyRoiSection';
import { ManualEdgeBento } from './landing/ManualEdgeBento';
import { PricingSection } from './landing/PricingSection';
import { RetentionTimeline } from './landing/RetentionTimeline';
import { FaqAccordion, LANDING_FAQS } from './landing/FaqAccordion';
import { QuickInquiryForm } from './landing/QuickInquiryForm';
import { Footer } from './landing/Footer';
import { MobileStickyCta } from './landing/MobileStickyCta';
import '../styles/landing.css';

interface LandingPageProps {
  onGetStarted: (mode?: 'signin' | 'signup') => void;
}

export function LandingPage({ onGetStarted }: LandingPageProps) {
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocType | null>(null);
  const [quote,setQuote]=useState<Quote|null>(null);
  useEffect(()=>{
    let active=true;
    getQuote().then(q=>{if(active)setQuote(q);}).catch(()=>{});
    return ()=>{active=false;};
  },[]);
  const [scrollPct, setScrollPct] = useState(0);
  const [showStickyMobile, setShowStickyMobile] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      setScrollPct(total > 0 ? Math.min(100, Math.max(0, (window.scrollY / total) * 100)) : 0);

      const footer = document.getElementById('tdp-landing-footer');
      const footerTop = footer ? footer.getBoundingClientRect().top : Infinity;
      setShowStickyMobile(window.scrollY > 520 && footerTop > window.innerHeight - 20);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: 'TradeDiary Pro',
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Web',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'INR',
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: LANDING_FAQS.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
    ],
  };

  return (
    <div className="tdp-landing">
      <MarketBackdrop />
      <div className="tdp-landing-layer">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
        <div className="tdp-scroll-bar" style={{ width: `${scrollPct}%` }} aria-hidden="true" />

        {quote?.coupon && <LaunchBanner quote={quote} />}
        <Navbar onGetStarted={onGetStarted} />

        <main>
          <HeroSection onGetStarted={onGetStarted} />
          <div className="tdp-section-lazy"><ProductTour /></div>
          <div className="tdp-section-lazy"><QuickEntrySandbox /></div>
          <div className="tdp-section-lazy"><BrokerageCalculator /></div>
          <div className="tdp-section-lazy"><PsychologyRoiSection quote={quote} /></div>
          <div className="tdp-section-lazy"><ManualEdgeBento /></div>
          <div className="tdp-section-lazy"><PricingSection quote={quote} onGetStarted={onGetStarted} /></div>
          <div className="tdp-section-lazy"><RetentionTimeline onOpenLegal={setActiveLegalDoc} /></div>
          <div className="tdp-section-lazy"><FaqAccordion onOpenLegal={setActiveLegalDoc} /></div>
          <div className="tdp-section-lazy"><QuickInquiryForm onGetStarted={onGetStarted} /></div>
        </main>

        <Footer onOpenLegal={setActiveLegalDoc} />
        <MobileStickyCta visible={showStickyMobile} onGetStarted={onGetStarted} />

        <LegalPages
          activeDoc={activeLegalDoc}
          onClose={() => setActiveLegalDoc(null)}
          onSelectDoc={(doc) => setActiveLegalDoc(doc)}
        />
      </div>
    </div>
  );
}
