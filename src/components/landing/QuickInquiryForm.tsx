import { useState } from 'react';
import { ArrowRight, CheckCircle2, Send } from 'lucide-react';
import { getSupabaseClient } from '../../utils/supabaseClient';

interface QuickInquiryFormProps {
  onGetStarted: (mode?: 'signin' | 'signup') => void;
}

const TRADING_STYLES = [
  'Intraday',
  'Swing',
  'Option Spread Seller',
  'Commodity & Currency',
  'Multi-Segment',
] as const;

export function QuickInquiryForm({ onGetStarted }: QuickInquiryFormProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [tradingStyle, setTradingStyle] = useState<string>('Intraday');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<{ fullName?: string; email?: string; message?: string }>({});
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const validate = () => {
    const next: { fullName?: string; email?: string; message?: string } = {};
    if (fullName.trim().length < 2 || fullName.trim().length > 100) next.fullName = 'Please enter your full name.';
    if (email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Please enter a valid email address.';
    if (message.trim().length < 8 || message.trim().length > 2000) next.message = 'Please enter 8 to 2000 characters.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const client = getSupabaseClient();
      setFailure(false);
      if (!client) throw Error('Offline');
      const {error} = await client.rpc('td_submit_inquiry', {
        p_name: fullName.trim(), p_email: email.trim(), p_style: tradingStyle, p_message: message.trim(),
      });
      if (error) throw error;
      setSubmitted(true);
      setFullName('');
      setEmail('');
      setMessage('');
    } catch {
      setFailure(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="inquiry" className="tdp-container" style={{ paddingBottom: '64px' }}>
      <div className="tdp-card tdp-two-col" style={{ padding: '28px', gap: '28px' }}>
        {/* Left Conversion Pitch */}
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '14px' }}>
          <div className="tdp-eyebrow">START TODAY</div>
          <h2 className="tdp-h2">Trade with data, not memory.</h2>
          <p style={{ margin: 0, fontSize: '0.96rem', color: 'var(--muted)', lineHeight: 1.65 }}>
            30-day Free Trial with full access • Quarterly Pro ₹499 or Yearly Pro ₹1,599 • Manual renewal with zero auto-debit.
          </p>
          <div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onGetStarted('signup')}
              style={{ padding: '12px 22px', fontSize: '0.95rem', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
            >
              Start 30-Day Free Trial <ArrowRight size={16} />
            </button>
          </div>
        </div>

        {/* Right Quick Inquiry Form */}
        <div>
          <h3 style={{ margin: '0 0 6px', fontSize: '1.12rem', fontWeight: 800, color: 'var(--text)' }}>Quick Inquiry</h3>
          <p style={{ margin: '0 0 14px', fontSize: '0.84rem', color: 'var(--muted)' }}>
            Have a question before signing up? Ask us directly.
          </p>

          {submitted ? (
            <div
              role="status"
              style={{
                padding: '16px',
                borderRadius: '12px',
                background: 'var(--profit-bg)',
                border: '1px solid var(--profit-border)',
                color: 'var(--profit)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                fontSize: '0.9rem',
              }}
            >
              <CheckCircle2 size={18} style={{ marginTop: '2px', flexShrink: 0 }} />
              <div>
                <strong>Inquiry received!</strong> Thank you for reaching out. Support replies during business hours
                (Mon–Fri, 10:00 AM – 6:00 PM IST).
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {failure && <p role="alert" style={{color:'var(--loss)'}}>Inquiry not sent. Your message is still here. Try again later.</p>}
              <div>
                <input
                  type="text"
                  className="input-field"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  aria-label="Full Name"
                  style={{ width: '100%' }}
                />
                {errors.fullName && <div style={{ fontSize: '0.75rem', color: 'var(--loss)', marginTop: '3px' }}>{errors.fullName}</div>}
              </div>

              <div className="tdp-form-2col">
                <div>
                  <input
                    type="email"
                    className="input-field"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Address"
                    aria-label="Email Address"
                    style={{ width: '100%' }}
                  />
                  {errors.email && <div style={{ fontSize: '0.75rem', color: 'var(--loss)', marginTop: '3px' }}>{errors.email}</div>}
                </div>
                <div>
                  <select
                    className="input-field"
                    value={tradingStyle}
                    onChange={(e) => setTradingStyle(e.target.value)}
                    aria-label="Trading Style"
                    style={{ width: '100%' }}
                  >
                    {TRADING_STYLES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <textarea
                  className="input-field"
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Your question..."
                  aria-label="Message"
                  style={{ width: '100%', resize: 'vertical' }}
                />
                {errors.message && <div style={{ fontSize: '0.75rem', color: 'var(--loss)', marginTop: '3px' }}>{errors.message}</div>}
              </div>

              <button
                type="submit"
                className="btn btn-secondary"
                disabled={loading}
                style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '9px 16px' }}
              >
                <Send size={14} /> {loading ? 'Sending...' : 'Send Inquiry'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
