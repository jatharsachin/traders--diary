import { Zap, Shield, Layers, FileSpreadsheet } from 'lucide-react';

export function ManualEdgeBento() {
  return (
    <section id="features" className="tdp-container" style={{ paddingBottom: '58px' }}>
      <div style={{ textAlign: 'center', marginBottom: '26px' }}>
        <div className="tdp-eyebrow" style={{ marginBottom: '10px' }}>THE MANUAL EDGE</div>
        <h2 className="tdp-h2">Built for Speed, Privacy &amp; Indian FY Clarity.</h2>
      </div>

      <div className="tdp-bento-grid">
        <div className="tdp-card tdp-bento-span-2" style={{ padding: '22px' }}>
          <div style={{ color: 'var(--profit)', marginBottom: '10px' }}><Zap size={20} /></div>
          <h3 style={{ margin: '0 0 8px', fontSize: '1.08rem', fontWeight: 700, color: 'var(--text)' }}>
            Quick Entry + Full Trade Form
          </h3>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.6 }}>
            Capture executions in under 15 seconds during live market hours with Quick Entry, then review setups,
            stop-loss adherence, and psychology notes calmly after market close using the Full Trade Form.
          </p>
        </div>

        <div className="tdp-card" style={{ padding: '22px' }}>
          <div style={{ color: 'var(--accent)', marginBottom: '10px' }}><Shield size={20} /></div>
          <h3 style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 700, color: 'var(--text)' }}>
            100% Credential Privacy
          </h3>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.6 }}>
            Zero external account logins, zero read-access API keys, and zero sync failures. Your trading accounts stay completely private.
          </p>
        </div>

        <div className="tdp-card" style={{ padding: '22px' }}>
          <div style={{ color: 'var(--warning)', marginBottom: '10px' }}><Layers size={20} /></div>
          <h3 style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 700, color: 'var(--text)' }}>
            Indian Multi-Segment Native
          </h3>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.6 }}>
            Track Equity Intraday &amp; Delivery, F&amp;O Futures/Options/Spreads, Commodity, and Currency in ₹ with Indian numbering.
          </p>
        </div>

        <div className="tdp-card tdp-bento-span-2" style={{ padding: '22px' }}>
          <div style={{ color: 'var(--accent)', marginBottom: '10px' }}><FileSpreadsheet size={20} /></div>
          <h3 style={{ margin: '0 0 8px', fontSize: '1.08rem', fontWeight: 700, color: 'var(--text)' }}>
            FY (April–March) Tax &amp; CA Clarity
          </h3>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.6 }}>
            Clean segregation of segments, charges drag, and ledger records ready for review with your Chartered Accountant.
            TradeDiary Pro is an analytical journal for planning—not a tax filing portal or advisory service.
          </p>
        </div>
      </div>
    </section>
  );
}
