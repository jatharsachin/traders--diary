import { useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, KeyRound, Loader2, CheckCircle2, Trash2 } from 'lucide-react';
import { getSupabaseClient } from '../utils/supabaseClient';
import { toast } from '../utils/toast';

interface TotpFactor {
  id: string;
  friendly_name?: string;
  status: string;
}

export function TwoFactorSettings() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [verifiedFactor, setVerifiedFactor] = useState<TotpFactor | null>(null);
  const [pendingFactorId, setPendingFactorId] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState('');

  const loadFactors = async () => {
    const client = getSupabaseClient();
    if (!client) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await client.auth.mfa.listFactors();
      if (!error && data?.totp) {
        const active = data.totp.find((f: TotpFactor) => f.status === 'verified') || null;
        setVerifiedFactor(active);
      }
    } catch {
      // Ignore offline/unconfigured errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFactors();
  }, []);

  const handleStartEnroll = async () => {
    const client = getSupabaseClient();
    if (!client) {
      toast.error('Supabase client is not configured.');
      return;
    }
    setBusy(true);
    try {
      // Clean up any stale unverified factors first so enroll never collides
      const { data: existing } = await client.auth.mfa.listFactors();
      const unverified = existing?.totp?.filter((f: TotpFactor) => f.status !== 'verified') || [];
      for (const f of unverified) {
        await client.auth.mfa.unenroll({ factorId: f.id });
      }

      const { data, error } = await client.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `TradeDiary Pro (${new Date().toISOString().slice(0, 10)})`,
      });
      if (error) throw error;
      setPendingFactorId(data.id);
      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret);
      setCode('');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to start 2FA setup.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEnroll = async () => {
    const cleanCode = code.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      toast.error('Enter the 6-digit code from your Authenticator app.');
      return;
    }
    const client = getSupabaseClient();
    if (!client || !pendingFactorId) return;
    setBusy(true);
    try {
      const { error } = await client.auth.mfa.challengeAndVerify({
        factorId: pendingFactorId,
        code: cleanCode,
      });
      if (error) throw error;
      toast.success('Two-Factor Authentication (2FA) enabled!');
      setPendingFactorId(null);
      setQrCode(null);
      setSecret(null);
      setCode('');
      await loadFactors();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Invalid 6-digit code.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisable2FA = async () => {
    if (!verifiedFactor) return;
    const client = getSupabaseClient();
    if (!client) return;
    setBusy(true);
    try {
      const { error } = await client.auth.mfa.unenroll({ factorId: verifiedFactor.id });
      if (error) throw error;
      toast.info('Two-Factor Authentication (2FA) disabled.');
      setVerifiedFactor(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Could not disable 2FA.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '20px', border: '1px solid rgba(59, 130, 246, 0.28)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
        <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShieldCheck size={17} color="#3b82f6" />
          Two-Factor Authentication (2FA / Authenticator App)
        </h3>
        {!loading && (
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 700,
              padding: '3px 10px',
              borderRadius: '999px',
              background: verifiedFactor ? 'rgba(16, 185, 129, 0.16)' : 'rgba(245, 158, 11, 0.16)',
              color: verifiedFactor ? '#10b981' : '#f59e0b',
            }}
          >
            {verifiedFactor ? '2FA Enabled' : '2FA Not Enabled'}
          </span>
        )}
      </div>

      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 14px', lineHeight: 1.55 }}>
        तुमचे TradeDiary Pro खाते सुरक्षित ठेवण्यासाठी Google Authenticator किंवा Authy अ‍ॅपद्वारे 2FA सुरू करा.
        लॉगिन करताना पासवर्डसोबत ६-अंकी OTP कोड विचारला जाईल.
      </p>

      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          <Loader2 size={15} className="animate-spin" /> Checking 2FA status...
        </div>
      ) : verifiedFactor ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', padding: '12px', borderRadius: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <CheckCircle2 size={18} color="#10b981" />
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{verifiedFactor.friendly_name || 'Authenticator App'}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Active TOTP factor protecting every login</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={handleDisable2FA}
            style={{ fontSize: '0.78rem', color: 'var(--color-loss)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Trash2 size={14} /> Disable 2FA
          </button>
        </div>
      ) : qrCode ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '14px', borderRadius: '12px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center' }}>
            <div style={{ background: '#ffffff', padding: '8px', borderRadius: '10px', flexShrink: 0 }}>
              <img src={qrCode} alt="2FA QR Code" style={{ width: '140px', height: '140px', display: 'block' }} />
            </div>
            <div style={{ flex: 1, minWidth: '210px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>1. Scan QR code in Google Authenticator / Authy</div>
              {secret && (
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                  Manual key: <code style={{ color: 'var(--text-main)', fontWeight: 600 }}>{secret}</code>
                </div>
              )}
              <div style={{ fontSize: '0.82rem', fontWeight: 600, marginTop: '4px' }}>2. Enter 6-digit verification code</div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="input-field"
                  style={{ width: '140px', textAlign: 'center', letterSpacing: '0.2em', fontWeight: 700 }}
                />
                <button type="button" className="btn btn-primary" disabled={busy} onClick={handleVerifyEnroll}>
                  {busy ? 'Verifying...' : 'Verify & Enable'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={busy}
                  onClick={() => {
                    setQrCode(null);
                    setSecret(null);
                    setPendingFactorId(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            <ShieldAlert size={16} color="#f59e0b" />
            <span>Recommended for account &amp; trading data protection</span>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={handleStartEnroll}
            style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
            <span>Enable 2FA</span>
          </button>
        </div>
      )}
    </div>
  );
}
