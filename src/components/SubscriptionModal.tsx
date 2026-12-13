import { useEffect, useState } from 'react';
import { CalendarClock, Check, Crown, Loader2, Lock, Receipt, ShieldCheck, TicketPercent, X } from 'lucide-react';
import { getSupabaseClient } from '../utils/supabaseClient';
import { toast } from '../utils/toast';
import {
  getSubscriptionDaysRemaining,
  getTrialDaysRemaining,
  isProEntitled,
  resolveAccountAccessState,
  SAAS_PLANS,
} from '../utils/subscriptionEntitlements';
import {
  applyCouponDiscount,
  computeEarlyOrRenewalPeriod,
  loadRazorpayCheckoutScript,
  type ExtendedSubscriptionSnapshot,
} from '../utils/subscriptionFlow';
import { getQuote, quotedPricing, type Coupon, type Quote } from '../utils/priceQuote';

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscription: ExtendedSubscriptionSnapshot;
  userEmail?: string;
  userName?: string;
  onSubscriptionUpdated: (next: ExtendedSubscriptionSnapshot) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface GenuinePaymentRow {
  id: string;
  razorpay_payment_id: string | null;
  amount_paise: number;
  plan: string;
  billing_cycle: string | null;
  status: string;
  created_at: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function formatDateIn(iso?: string | null): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function SubscriptionModal({
  isOpen,
  onClose,
  subscription,
  userEmail,
  userName,
  onSubscriptionUpdated,
  showToast = (message, type = 'info') => toast[type](message),
}: SubscriptionModalProps) {
  const [billingCycle, setBillingCycle] = useState<'quarterly' | 'yearly'>('yearly');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [historyState, setHistoryState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [paymentHistory, setPaymentHistory] = useState<GenuinePaymentRow[]>([]);
  const [quote, setQuote] = useState<Quote>({
    proQuarterlyInr: subscription.pricing?.proQuarterlyInr || 499,
    proYearlyInr: subscription.pricing?.proYearlyInr || 1599,
    quarterlyMonths: subscription.pricing?.quarterlyMonths || 3,
    yearlyMonths: subscription.pricing?.yearlyMonths || 12,
    yearlyFreeMonths: subscription.pricing?.yearlyFreeMonths ?? 0,
    autoCalculateYearly: subscription.pricing?.autoCalculateYearly ?? false,
    yearlyManualOverrideInr: subscription.pricing?.yearlyManualOverrideInr ?? 1599,
    trialDays: subscription.pricing?.trialDays || 30,
    paymentGatewayEnabled: subscription.pricing?.paymentGatewayEnabled ?? false,
    freeMaxMonthlyTrades: 0,
    freeMaxBrokerAccounts: 0,
    coupon: null,
  });
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<'loading' | 'ok' | 'error'>('loading');

  const lifetime = Boolean(subscription.staff || subscription.isOwnerLifetime);

  useEffect(() => {
    if (!isOpen || lifetime || subscription.personal) return;
    let active = true;
    getQuote('')
      .then((q) => {
        if (!active) return;
        setQuote(q);
        setReady('ok');
      })
      .catch(() => {
        if (active) setReady('error');
      });

    const client = getSupabaseClient();
    if (client) {
      Promise.resolve(
        client
          .from('payments')
          .select('id,razorpay_payment_id,amount_paise,plan,billing_cycle,status,created_at')
          .order('created_at', { ascending: false })
          .limit(20)
      )
        .then(({ data, error }) => {
          if (!active) return;
          if (error || !Array.isArray(data)) { setHistoryState('error'); return; }
          setHistoryState('ready');
          setPaymentHistory(data as GenuinePaymentRow[]);
        })
        .catch(() => { if (active) setHistoryState('error'); });
    }

    return () => {
      active = false;
    };
  }, [isOpen, lifetime, subscription.personal]);

  if (!isOpen) return null;

  if (lifetime) {
    return (
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9999,
          background: 'rgba(6, 10, 18, 0.78)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px',
        }}
      >
        <div
          className="glass-card"
          onClick={(e) => e.stopPropagation()}
          style={{
            width: 'min(520px, 100%)',
            borderRadius: '16px',
            border: '1px solid var(--border-strong)',
            background: 'var(--surface)',
            color: 'var(--text)',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '1.1rem' }}>
              <Crown size={19} color="#10b981" />
              <span>My Subscription</span>
            </div>
            <button type="button" className="btn btn-secondary" onClick={onClose} style={{ padding: '6px 10px' }}>
              <X size={16} />
            </button>
          </div>
          <div style={{ padding: '16px', borderRadius: '12px', background: 'var(--surface-elevated)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 700, color: '#10b981' }}>
              <Lock size={14} />
              <span>Protected Owner</span>
            </div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800 }}>Lifetime Pro</div>
            <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
              Validity: <strong>No Expiry</strong> • All analytics, reporting, and administrative privileges are permanently active.
            </div>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    );
  }

  if (subscription.personal || ready === 'loading') {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-content glass-card" style={{ padding: 24 }} onClick={(e) => e.stopPropagation()}>
          <p>{subscription.personal ? 'Personal local installation — no subscription required.' : 'Loading My Subscription…'}</p>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    );
  }

  const computed = quotedPricing(quote, null);
  const basePrice = billingCycle === 'yearly' ? computed.yearlyPriceInr : computed.quarterlyPriceInr;
  const finalPrice = appliedCoupon
    ? applyCouponDiscount(basePrice, appliedCoupon.discountType, appliedCoupon.discountValue)
    : basePrice;

  const accessState = resolveAccountAccessState(subscription);
  const trialDaysLeft = getTrialDaysRemaining(subscription);
  const subDaysLeft = getSubscriptionDaysRemaining(subscription);
  const proActive = isProEntitled(subscription);
  const schedulePreview = computeEarlyOrRenewalPeriod(subscription, billingCycle);
  const gatewayEnabled = quote.paymentGatewayEnabled === true;

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCoupon(null);
      return;
    }
    try {
      const q = await getQuote(code);
      setQuote(q);
      if (!q.coupon) {
        setAppliedCoupon(null);
        showToast('Coupon code is invalid, expired, or fully redeemed.', 'error');
        return;
      }
      setAppliedCoupon(q.coupon);
      showToast(`Coupon ${q.coupon.code} applied!`, 'success');
    } catch {
      setAppliedCoupon(null);
      showToast('Could not verify coupon right now.', 'error');
    }
  };

  const handleRazorpayCheckout = async () => {
    if (!gatewayEnabled) {
      showToast('Payments are not available yet.', 'info');
      return;
    }
    setBusy(true);
    try {
      const client = getSupabaseClient();
      if (!client) {
        showToast('Cloud billing requires an active Supabase session.', 'error');
        setBusy(false);
        return;
      }
      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        showToast('Could not load Razorpay Checkout script. Please check internet connection.', 'error');
        setBusy(false);
        return;
      }

      const { data: orderData, error: orderError } = await client.functions.invoke('create-razorpay-order', {
        body: {
          billingCycle,
          couponCode: appliedCoupon?.code || undefined,
          expectedAmount: finalPrice,
        },
      });
      if (orderError || !orderData?.orderId || !orderData?.keyId) {
        showToast(orderError?.message || 'Unable to initiate Razorpay order.', 'error');
        setBusy(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || 'INR',
        name: 'TradeDiary Pro',
        description: `Pro Subscription (${billingCycle === 'yearly' ? `${computed.yearlyMonths} Months` : `${computed.quarterlyMonths} Months`})`,
        order_id: orderData.orderId,
        prefill: {
          email: userEmail || '',
          name: userName || '',
        },
        theme: { color: '#10b981' },
        modal: {
          ondismiss: () => setBusy(false),
        },
        handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          try {
            const { data: verifyData, error: verifyErr } = await client.functions.invoke('verify-razorpay-payment', {
              body: response,
            });
            if (verifyErr || !verifyData?.verified) {
              showToast(verifyErr?.message || 'Payment verification failed. Contact support with Payment ID.', 'error');
            } else {
              onSubscriptionUpdated({
                ...subscription,
                plan: 'pro',
                status: 'active',
                accessState: 'SUBSCRIPTION_ACTIVE',
                billingCycle,
                currentPeriodEnd: verifyData.currentPeriodEnd,
                autopayEnabled: false,
              });
              showToast('Pro subscription activated! Thank you for upgrading.', 'success');
              onClose();
            }
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Payment verification error.', 'error');
          } finally {
            setBusy(false);
          }
        },
      });
      rzp.open();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to start checkout.', 'error');
      setBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(6, 10, 18, 0.78)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        className="glass-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(660px, 100%)',
          maxHeight: '90vh',
          overflowY: 'auto',
          borderRadius: '16px',
          border: '1px solid var(--border-strong)',
          background: 'var(--surface)',
          color: 'var(--text)',
          padding: '22px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '1.1rem' }}>
            <Crown size={19} color="#10b981" />
            <span>My Subscription &amp; Billing</span>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onClose} style={{ padding: '6px 10px' }}>
            <X size={16} />
          </button>
        </div>

        {/* Current Plan & Account Status */}
        <div style={{ padding: '12px 14px', borderRadius: '10px', background: 'var(--surface-elevated)', border: '1px solid var(--border)', display: 'grid', gap: '6px' }}>
          <div style={{ fontSize: '0.74rem', color: 'var(--muted)', letterSpacing: '0.04em' }}>
            ACCOUNT ACCESS STATE: <strong>{accessState}</strong>
          </div>
          <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>
            {accessState === 'TRIAL_ACTIVE'
              ? `Free Trial (${trialDaysLeft} Day${trialDaysLeft === 1 ? '' : 's'} Remaining)`
              : accessState === 'SUBSCRIPTION_ACTIVE' && proActive
                ? `Pro Plan (${subscription.billingCycle === 'yearly' ? 'Yearly' : 'Quarterly'}) — ${subDaysLeft} Day${subDaysLeft === 1 ? '' : 's'} Remaining`
                : accessState === 'COMPLIMENTARY_ACCESS'
                  ? 'Complimentary Pro Access'
                  : 'Read-Only Mode Active (Trial / Subscription Expired)'}
          </div>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '0.78rem', color: 'var(--muted)' }}>
            <span>Trial End: <strong>{formatDateIn(subscription.trialEndsAt)}</strong></span>
            <span>Subscription Expiry: <strong>{formatDateIn(subscription.currentPeriodEnd)}</strong></span>
            <span>Renewal Eligibility: <strong>{accessState === 'SUSPENDED' ? 'Contact Support' : 'Eligible (Manual)'}</strong></span>
          </div>
        </div>

        {/* Plan Selector */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
          <button
            type="button"
            disabled={busy}
            onClick={() => setBillingCycle('quarterly')}
            className={billingCycle === 'quarterly' ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ padding: '12px', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', height: 'auto', gap: '4px' }}
          >
            <div style={{ fontSize: '0.76rem', opacity: 0.85 }}>
              Quarterly Pro ({computed.quarterlyMonths} Months)
            </div>
            <div style={{ fontSize: '1.25rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
              ₹{computed.quarterlyPriceInr.toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '0.72rem', opacity: 0.8 }}>
              Effective ₹{computed.effectiveQuarterlyMonthlyInr.toLocaleString('en-IN')}/mo • Manual Renewal
            </div>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => setBillingCycle('yearly')}
            className={billingCycle === 'yearly' ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ padding: '12px', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', height: 'auto', gap: '4px' }}
          >
            <div style={{ fontSize: '0.72rem', fontWeight: 700, opacity: 0.95 }}>
              YEARLY PRO {computed.yearlySavingsPercent > 0 ? `• SAVE ${computed.yearlySavingsPercent}%` : ''}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
              <span style={{ fontSize: '1.25rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                ₹{computed.yearlyPriceInr.toLocaleString('en-IN')}
              </span>
              {computed.yearlySavingsInr > 0 && (
                <span style={{ fontSize: '0.8rem', textDecoration: 'line-through', opacity: 0.7, fontVariantNumeric: 'tabular-nums' }}>
                  ₹{computed.regularAnnualEquivalentInr.toLocaleString('en-IN')}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.72rem', opacity: 0.85 }}>
              {computed.yearlyMonths} Months • Save ₹{computed.yearlySavingsInr.toLocaleString('en-IN')} ({computed.yearlySavingsPercent}%)
            </div>
          </button>
        </div>

        {/* Renewal / Early Purchase Preview */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            background: 'rgba(16, 185, 129, 0.08)',
            border: '1px solid rgba(16, 185, 129, 0.28)',
            fontSize: '0.8rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}>
            <CalendarClock size={15} color="#10b981" />
            <span>Renewal Preview ({schedulePreview.months} Calendar Months)</span>
          </div>
          <div>
            Start Date: <strong>{formatDateIn(schedulePreview.startsAt)}</strong> &nbsp;→&nbsp; Expiry Date:{' '}
            <strong>{formatDateIn(schedulePreview.endsAt)}</strong>
          </div>
          {schedulePreview.isEarlyTrialPurchase && (
            <div style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>
              Your remaining {schedulePreview.preservedTrialDays} trial day{schedulePreview.preservedTrialDays === 1 ? '' : 's'} are preserved — paid access starts after trial ends.
            </div>
          )}
        </div>

        {/* Plan Features */}
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px', fontSize: '0.82rem' }}>
          {(billingCycle === 'yearly' ? SAAS_PLANS.yearly.features : SAAS_PLANS.quarterly.features).map((f) => (
            <li key={f} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Check size={14} color="#10b981" /> <span>{f}</span>
            </li>
          ))}
        </ul>

        {/* Coupon */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '180px' }}>
            <TicketPercent size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
            <input
              type="text"
              className="input-field"
              value={couponInput}
              disabled={busy}
              onChange={(e) => {
                setCouponInput(e.target.value);
                setAppliedCoupon(null);
              }}
              placeholder="Enter coupon code"
              style={{ width: '100%', paddingLeft: '32px' }}
            />
          </div>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={handleApplyCoupon}>
            Apply Coupon
          </button>
        </div>

        {/* Payment CTA */}
        {!gatewayEnabled ? (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '10px',
              background: 'var(--surface-elevated)',
              border: '1px solid var(--border)',
              fontSize: '0.84rem',
              color: 'var(--muted)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <ShieldCheck size={16} />
            <span><strong>Payments are not available yet.</strong> Razorpay checkout will be enabled once commercial billing goes live.</span>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || (!!couponInput.trim() && !appliedCoupon)}
            onClick={handleRazorpayCheckout}
            style={{ width: '100%', padding: '12px', fontSize: '0.94rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
            <span>{busy ? 'Starting Razorpay Checkout...' : `Pay ₹${finalPrice.toLocaleString('en-IN')} with Razorpay`}</span>
          </button>
        )}

        {/* Genuine Payment History & Receipts */}
        <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '0.86rem' }}>
            <Receipt size={15} />
            <span>Payment History &amp; Receipts</span>
          </div>
          {historyState === 'loading' ? 'Loading payments…' : historyState === 'error' ? 'Payment history unavailable.' : paymentHistory.length === 0 ? (
            <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
              No payment records yet. Digital receipts appear here after verified transactions.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '6px', fontSize: '0.8rem' }}>
              {paymentHistory.map((p) => (
                <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: '8px', background: 'var(--surface-elevated)' }}>
                  <span>
                    {formatDateIn(p.created_at)} • {p.billing_cycle || p.plan} ({p.status})
                  </span>
                  <strong className="tdp-mono">₹{Math.round(p.amount_paise / 100).toLocaleString('en-IN')}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
