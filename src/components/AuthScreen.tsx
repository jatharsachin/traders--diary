import { slideSelection } from '../utils/motion';
import { ThemeSwitch } from './ui/ThemeSwitch';
import React, { useState, useEffect } from 'react';
import { useTradeStore } from '../store/useTradeStore';
import { getSupabaseClient } from '../utils/supabaseClient';
import logoImg from '../assets/tradediary_logo.webp';
import { Mail, Lock, LogIn, UserPlus, AlertCircle, Loader2, User, Phone, KeyRound, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { toast } from '../utils/toast';

interface AuthScreenProps {
  recoveryMode?: boolean;
  onRecoveryComplete?: () => void;
  mfaMode?: boolean;
  onMfaVerified?: () => void;
  initialView?: 'signin' | 'signup';
  onBackToHome?: () => void;
}

export function AuthScreen({ recoveryMode = false, onRecoveryComplete, mfaMode = false, onMfaVerified, initialView = 'signin', onBackToHome }: AuthScreenProps) {
  const { signInUser, signUpUser, signInWithGoogle, sendPasswordResetEmail, updatePassword, signOutUser } = useTradeStore();
  const [view, setView] = useState<'signin' | 'signup' | 'forgot' | 'recovery' | 'mfa'>(
    recoveryMode ? 'recovery' : mfaMode ? 'mfa' : initialView
  );
  const [mfaCode, setMfaCode] = useState('');
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    if (recoveryMode) {
      setView('recovery');
    } else if (mfaMode) {
      setView('mfa');
    } else {
      setView(initialView);
    }
    setShowPassword(false);
    setShowConfirmPassword(false);
  }, [recoveryMode, mfaMode, initialView]);

  useEffect(() => {
    setShowPassword(false);
    setShowConfirmPassword(false);
  }, [view]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    // Forgot Password Flow
    if (view === 'forgot') {
      if (!email) {
        setError('Please enter your email address.');
        return;
      }
      setLoading(true);
      const { error: resetErr } = await sendPasswordResetEmail(email);
      setLoading(false);
      if (resetErr) {
        setError(resetErr.message || 'Failed to send password reset email.');
      } else {
        setSuccessMessage('Password reset link sent to your email! Please check your inbox.');
        setEmail('');
      }
      return;
    }

    // Password Recovery/Update Flow
    if (view === 'recovery') {
      if (!password || !confirmPassword) {
        setError('Please enter your new password and confirm it.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setLoading(true);
      const { error: updateErr } = await updatePassword(password);
      if (updateErr) {
        setError(updateErr.message || 'Failed to update password.');
        setLoading(false);
      } else {
        await signOutUser();
        setLoading(false);
        toast.success('Password updated successfully! Please sign in with your new password.');
        if (onRecoveryComplete) {
          onRecoveryComplete();
        } else {
          setView('signin');
        }
      }
      return;
    }

    // 2FA TOTP Verification Flow
    if (view === 'mfa') {
      const cleanCode = mfaCode.trim();
      if (!/^\d{6}$/.test(cleanCode)) {
        setError('Please enter the 6-digit code from your Authenticator app.');
        return;
      }
      const client = getSupabaseClient();
      if (!client) {
        setError('Supabase client is not configured.');
        return;
      }
      setLoading(true);
      try {
        let factorId = mfaFactorId;
        if (!factorId) {
          const { data: factorsData, error: factorsErr } = await client.auth.mfa.listFactors();
          if (factorsErr) throw factorsErr;
          const verifiedTotp = factorsData?.totp?.find((f: { status: string }) => f.status === 'verified');
          if (!verifiedTotp) {
            throw new Error('No verified 2FA authenticator factor found.');
          }
          factorId = verifiedTotp.id;
          setMfaFactorId(factorId);
        }
        const { error: verifyErr } = await client.auth.mfa.challengeAndVerify({
          factorId,
          code: cleanCode,
        });
        if (verifyErr) {
          setError(verifyErr.message || 'Invalid 2FA code. Please try again.');
        } else {
          toast.success('2FA verified successfully!');
          setMfaCode('');
          onMfaVerified?.();
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : '2FA verification failed.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Normal Registration / Sign Up Flow
    if (!email || !password) {
      setError('Please fill in all fields.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (view === 'signup') {
      if (!firstName || !lastName || !mobile) {
        setError('Please fill in all details (First Name, Last Name, and Mobile).');
        return;
      }
      if (!/^\+?[0-9\s-]{10,15}$/.test(mobile.trim())) {
        setError('Please enter a valid 10-digit mobile number.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setLoading(true);
      const { error: signUpErr } = await signUpUser(email, password, {
        first_name: firstName,
        last_name: lastName,
        mobile: mobile
      });
      setLoading(false);
      if (signUpErr) {
        setError(signUpErr.message || 'An error occurred during Sign Up.');
      } else {
        setSuccessMessage('Account created! A verification link has been sent to your email. Please verify your email before signing in.');
        toast.info('Verification email sent! Please verify your email before logging in.');
        setView('signin');
      }
    } else {
      // Normal Login / Sign In Flow
      setLoading(true);
      const { error: signInErr } = await signInUser(email, password);
      if (signInErr) {
        setLoading(false);
        setError(signInErr.message || 'Invalid email or password.');
        return;
      }
      const client = getSupabaseClient();
      if (client) {
        const { data: aal } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
          const { data: factorsData } = await client.auth.mfa.listFactors();
          const verifiedTotp = factorsData?.totp?.find((f: { status: string }) => f.status === 'verified');
          if (verifiedTotp) {
            setMfaFactorId(verifiedTotp.id);
            setLoading(false);
            setView('mfa');
            return;
          }
        }
      }
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    const { error: oauthErr } = await signInWithGoogle();
    if (oauthErr) {
      setLoading(false);
      setError(oauthErr.message || 'Google sign-in failed. Ensure Google OAuth is enabled in Supabase.');
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--bg)',
        backgroundImage: 'radial-gradient(circle at 50% 0%, rgba(138, 180, 248, 0.10) 0%, transparent 56%), var(--bg-dot-image)',
        backgroundSize: '100% 100%, var(--bg-dot-size)',
        backgroundPosition: '0 0, var(--bg-dot-pos)',
        backgroundAttachment: 'fixed',
        padding: 'var(--space-6)',
        fontFamily: 'var(--font-sans)',
        color: 'var(--text)',
        position: 'relative',
      }}
    >
      <div style={{ position: "absolute", top: 12, right: 12 }}><ThemeSwitch /></div>
      <div
        className="glass-card"
        style={{
          width: '100%',
          maxWidth: '410px',
          padding: 'var(--space-8) var(--space-6)',
          textAlign: 'center',
          background: 'var(--surface)',
          border: '1px solid var(--border-strong)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Logo and Brand */}
        <div style={{ marginBottom: '24px' }}>
          <img
            src={logoImg}
            alt="TradeDiary Pro Logo"
            style={{
              width: '56px',
              height: '56px',
              borderRadius: 'var(--radius-lg)',
              marginBottom: '14px',
              border: '1px solid var(--border)',
              objectFit: 'cover',
            }}
          />
          <h2
            style={{
              fontSize: '1.42rem',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              color: 'var(--text)',
              marginBottom: '6px',
            }}
          >
            {view === 'recovery' ? 'Reset Password' : view === 'mfa' ? 'Two-Factor Verification' : 'TradeDiary Pro'}
          </h2>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)', fontWeight: 400, marginBottom: (view === 'signin' || view === 'signup') ? '16px' : '0' }}>
            {view === 'recovery' 
              ? 'Enter your new credentials to secure your account' 
              : view === 'mfa'
                ? 'Enter the 6-digit code from your Authenticator app'
                : view === 'forgot'
                  ? 'Request a secure password recovery link'
                  : 'Trading journal & cognitive audit workspace'
            }
          </p>
          {(view === 'signin' || view === 'signup') && (
            <>
              {onBackToHome && (
                <div style={{ marginBottom: '12px', textAlign: 'left' }}>
                  <button
                    type="button"
                    onClick={onBackToHome}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--muted)',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    ← Back to Home
                  </button>
                </div>
              )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', padding: '4px', borderRadius: 'var(--radius-md)', background: 'var(--bg)', border: '1px solid var(--border)' }}>
              <button
                type="button"
                ref={view === 'signin' ? slideSelection : undefined} data-slide="soft"
                onClick={() => { setError(null); setSuccessMessage(null); setView('signin'); }}
                style={{
                  height: '32px',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: view === 'signin' ? 'var(--surface-hover)' : 'transparent',
                  color: view === 'signin' ? 'var(--text)' : 'var(--muted)',
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                ref={view === 'signup' ? slideSelection : undefined} data-slide="soft"
                onClick={() => { setError(null); setSuccessMessage(null); setView('signup'); }}
                style={{
                  height: '32px',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: view === 'signup' ? 'var(--surface-hover)' : 'transparent',
                  color: view === 'signup' ? 'var(--text)' : 'var(--muted)',
                }}
              >
                Create Account
              </button>
            </div>
            </>
          )}
        </div>

        {/* Error Notification */}
        {error && (
          <div
            style={{
              color: 'var(--color-loss)',
              backgroundColor: 'var(--color-loss-bg)',
              border: '1px solid var(--color-loss-border)',
              padding: '12px',
              borderRadius: '10px',
              fontSize: '0.78rem',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              marginBottom: '20px'
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>{error}</span>
          </div>
        )}

        {/* Success Notification */}
        {successMessage && (
          <div
            style={{
              color: 'var(--color-win)',
              backgroundColor: 'var(--color-win-bg)',
              border: '1px solid var(--color-win-border)',
              padding: '12px',
              borderRadius: '10px',
              fontSize: '0.78rem',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              marginBottom: '20px'
            }}
          >
            <span style={{ color: 'var(--color-win)', fontWeight: 'bold', marginRight: '6px' }}>✓</span>
            <span>{successMessage}</span>
          </div>
        )}

        {/* Auth Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px', textAlign: 'left' }}>
          {view === 'mfa' && (
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '6px' }}>
                Authenticator 6-Digit Code
              </label>
              <div style={{ position: 'relative' }}>
                <ShieldCheck size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="input-field"
                  style={{ width: '100%', paddingLeft: '36px', letterSpacing: '0.28em', fontWeight: 700, fontSize: '1.05rem', textAlign: 'center' }}
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  setMfaCode('');
                  setView('signin');
                }}
                style={{
                  marginTop: '10px',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                  padding: 0,
                  textDecoration: 'underline',
                }}
              >
                Cancel &amp; sign out
              </button>
            </div>
          )}

          {view === 'signup' && (
            <>
              <div className="grid-2col-equal-small" style={{ gap: '12px', marginBottom: 0 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <User size={12} /> First Name
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First Name"
                    className="form-input"
                    required
                    disabled={loading}
                    autoFocus
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <User size={12} /> Last Name
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Last Name"
                    className="form-input"
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Phone size={12} /> Mobile Number
                </label>
                <input
                  type="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="Mobile Number"
                  className="form-input"
                  required
                  disabled={loading}
                />
              </div>
            </>
          )}

          {view !== 'recovery' && (
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Mail size={12} /> Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="form-input"
                required
                disabled={loading}
                autoFocus={view === 'signin' || view === 'forgot'}
              />
            </div>
          )}

          {(view === 'signin' || view === 'signup') && (
            <div className="form-group" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: 0 }}>
                  <Lock size={12} /> Password
                </label>
                {view === 'signin' && (
                  <button
                    type="button"
                    onClick={() => { setError(null); setSuccessMessage(null); setView('forgot'); }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--primary)',
                      fontSize: '0.78rem',
                      cursor: 'pointer',
                      padding: 0,
                      fontWeight: 600,
                      textDecoration: 'underline'
                    }}
                  >
                    Forgot Password?
                  </button>
                )}
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="form-input"
                  style={{ paddingRight: '40px' }}
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-dim)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '4px'
                  }}
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}

          {view === 'signup' && (
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Lock size={12} /> Confirm Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="form-input"
                  style={{ paddingRight: '40px' }}
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-dim)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '4px'
                  }}
                  title={showConfirmPassword ? "Hide password" : "Show password"}
                >
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}

          {view === 'recovery' && (
            <>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <KeyRound size={12} /> New Password
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="New Password (min 6 characters)"
                    className="form-input"
                    style={{ paddingRight: '40px' }}
                    required
                    disabled={loading}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'var(--text-dim)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '4px'
                    }}
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Lock size={12} /> Confirm New Password
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="form-input"
                    style={{ paddingRight: '40px' }}
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'var(--text-dim)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '4px'
                    }}
                    title={showConfirmPassword ? "Hide password" : "Show password"}
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{
              width: '100%',
              marginTop: '10px',
              height: '42px',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.88rem',
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.7 : 1
            }}
            disabled={loading}
          >
            {loading ? (
              <Loader2 size={16} className="animate-spin" />
            ) : view === 'signup' ? (
              <UserPlus size={16} />
            ) : view === 'forgot' ? (
              <Mail size={16} />
            ) : view === 'recovery' ? (
              <KeyRound size={16} />
            ) : view === 'mfa' ? (
              <ShieldCheck size={16} />
            ) : (
              <LogIn size={16} />
            )}
            <span>
              {view === 'signup' && 'Create Account'}
              {view === 'forgot' && 'Send Reset Link'}
              {view === 'recovery' && 'Update Password'}
              {view === 'mfa' && 'Verify 2FA Code'}
              {view === 'signin' && 'Sign In to Journal'}
            </span>
          </button>

          {(view === 'signin' || view === 'signup') && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '2px 0' }}>
                <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
                <span style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>OR</span>
                <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
              </div>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="btn btn-secondary"
                style={{
                  width: '100%',
                  height: '42px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                  cursor: loading ? 'not-allowed' : 'pointer',
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                  <path fill="#34A853" d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.08.72-2.47 1.16-4.23 1.16-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.03 21.17 7.19 24 12 24Z" />
                  <path fill="#FBBC05" d="M5.02 14.01c-.25-.72-.39-1.49-.39-2.29s.14-1.57.39-2.29V6.29H1.01C.37 7.57 0 9.01 0 11.72c0 2.71.37 4.15 1.01 5.43l4.01-3.14Z" />
                  <path fill="#EA4335" d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.83 1.01 6.29l4.01 3.14c.98-2.95 3.73-5.14 6.98-5.14Z" />
                </svg>
                <span>{view === 'signup' ? 'Sign up with Google' : 'Continue with Google'}</span>
              </button>
            </>
          )}
        </form>

        {/* Switch Modes */}
        <div style={{ marginTop: '28px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          {view === 'signup' && (
            <span>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => { setError(null); setSuccessMessage(null); setView('signin'); }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--accent-light)',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: 0,
                  textDecoration: 'none'
                }}
              >
                Sign In
              </button>
            </span>
          )}
          {view === 'signin' && (
            <span>
              Don't have an account?{' '}
              <button
                type="button"
                onClick={() => { setError(null); setSuccessMessage(null); setView('signup'); }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--accent-light)',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: 0,
                  textDecoration: 'none'
                }}
              >
                Register Here
              </button>
            </span>
          )}
          {view === 'forgot' && (
            <span>
              Remembered your password?{' '}
              <button
                type="button"
                onClick={() => { setError(null); setSuccessMessage(null); setView('signin'); }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--accent-light)',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: 0,
                  textDecoration: 'none'
                }}
              >
                Back to Login
              </button>
            </span>
          )}
          {view === 'recovery' && (
            <span>
              Want to cancel recovery?{' '}
              <button
                type="button"
                onClick={async () => {
                  setError(null);
                  setSuccessMessage(null);
                  await signOutUser();
                  if (onRecoveryComplete) {
                    onRecoveryComplete();
                  } else {
                    setView('signin');
                  }
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--color-loss)',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: 0,
                  textDecoration: 'underline'
                }}
              >
                Cancel and Log Out
              </button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
