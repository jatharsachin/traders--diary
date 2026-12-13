import { useEffect, useState } from 'react';
import { CalendarClock, Check, Crown, Loader2, ShieldCheck, TicketPercent, X } from 'lucide-react';
import { getSupabaseClient } from '../utils/supabaseClient';
import {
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
import { toast } from '../utils/toast';
import { quotedPricing, getQuote, type Coupon, type Quote } from '../utils/priceQuote';

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscription: ExtendedSubscriptionSnapshot;
  userEmail?: string;
  userName?: string;
  onSubscriptionUpdated: (next: ExtendedSubscriptionSnapshot) => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function formatDateIn(iso: string): string {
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
  const [quote, setQuote] = useState<Quote>({
    proQuarterlyInr: subscription.pricing?.proQuarterlyInr || 399,
    proYearlyInr: subscription.pricing?.proYearlyInr || 1330,
    quarterlyMonths: subscription.pricing?.quarterlyMonths || 3,
    yearlyMonths: subscription.pricing?.yearlyMonths || 12,
    yearlyFreeMonths: subscription.pricing?.yearlyFreeMonths ?? 2,
    autoCalculateYearly: subscription.pricing?.autoCalculateYearly ?? true,
    yearlyManualOverrideInr: subscription.pricing?.yearlyManualOverrideInr ?? null,
    trialDays: subscription.pricing?.trialDays || 30,
    freeMaxMonthlyTrades: 0,
    freeMaxBrokerAccounts: 0,
    coupon: null,
  });
  const [busy, setBusy] = useState(false);

  const [ready, setReady] = useState<'loading' | 'ok' | 'error'>('loading');
  const lifetime = subscription.staff || subscription.isOwnerLifetime;
  useEffect(() => {
    if (!isOpen || lifetime || subscription.personal) return;
    let active = true;
    getQuote().then(q => {
      if (!active) return;
      setQuote(q);
      setCouponInput(q.coupon?.code ?? '');
      setAppliedCoupon(q.coupon);
      setReady('ok');
    }).catch(() => { if (active) setReady('error'); });
    return () => { active = false; };
  }, [isOpen, lifetime, subscription.personal]);

  if (!isOpen) return null;
  if (lifetime || subscription.personal || ready !== 'ok') return (
    <div className="modal-overlay"><div className="modal-content glass-card" style={{padding:24}}>
      <p>{lifetime ? 'Lifetime Pro · No renewal needed.' : subscription.personal || ready === 'error'
        ? 'Live pricing unavailable. Please try again later.' : 'Loading plans…'}</p>
      <button className="btn btn-secondary" onClick={onClose}>Close</button>
    </div></div>
  );
  const computed = quotedPricing(quote, null);
  const basePrice = billingCycle === 'yearly' ? computed.yearlyPriceInr : computed.quarterlyPriceInr;
  const finalPrice = appliedCoupon
    ? applyCouponDiscount(basePrice, appliedCoupon.discountType, appliedCoupon.discountValue)
    : basePrice;

  const accessState = resolveAccountAccessState(subscription);
  const trialDaysLeft = getTrialDaysRemaining(subscription);
  const proActive = isProEntitled(subscription);
  const schedulePreview = computeEarlyOrRenewalPeriod(subscription, billingCycle);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCoupon(null);
      return;
    }
    setBusy(true);
    try {
      const q = await getQuote(code);
      setQuote(q);
      if (!q.coupon) {
        setAppliedCoupon(null);
        showToast?.('Coupon code is invalid, expired, or fully redeemed.', 'error');
        return;
      }
      setAppliedCoupon(q.coupon);
      showToast?.(`Coupon ${q.coupon.code} applied!`, 'success');
    } catch {
      setAppliedCoupon(null);
      showToast?.('Could not verify coupon right now.', 'error');
    } finally { setBusy(false); }
  };

  const handleRazorpayCheckout = async () => {
    setBusy(true);
    try {
      const client = getSupabaseClient();
      if (!client) {
        showToast?.('Cloud billing requires an active Supabase session.', 'error');
        setBusy(false);
        return;
      }
      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        showToast?.('Could not load Razorpay Checkout script. Please check internet connection.', 'error');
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
        showToast?.(orderError?.message || 'Unable to initiate Razorpay order. Ensure Edge Functions are deployed.', 'error');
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
              showToast?.(verifyErr?.message || 'Payment verification failed. Contact support with Payment ID.', 'error');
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
              showToast?.('Pro subscription activated! Thank you for upgrading.', 'success');
              onClose();
            }
          } catch (err) {
            showToast?.(err instanceof Error ? err.message : 'Payment verification error.', 'error');
          } finally {
            setBusy(false);
          }
        },
      });
      rzp.open();
    } catch (err) {
      showToast?.(err instanceof Error ? err.message : 'Failed to start checkout.', 'error');
      setBusy(false);
    }
  };

  return (
    <div
      onClick={busy ? undefined : onClose}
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
          width: 'min(640px, 100%)',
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
            <span>Subscription &amp; Billing</span>
          </div>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose} style={{ padding: '6px 10px' }}>
            <X size={16} />
          </button>
        </div>

        {/* Current Plan Status */}
        <div style={{ padding: '12px 14px', borderRadius: '10px', background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.74rem', color: 'var(--muted)', letterSpacing: '0.04em' }}>
            CURRENT STATUS ({accessState})
          </div>
          <div style={{ fontWeight: 700, fontSize: '0.96rem', marginTop: '3px' }}>
            {accessState === 'TRIAL_ACTIVE'
              ? `Your Free Trial: ${trialDaysLeft} Day${trialDaysLeft === 1 ? '' : 's'} Remaining`
              : accessState === 'SUBSCRIPTION_ACTIVE' && proActive
                ? `Pro Active (${subscription.billingCycle === 'yearly' ? 'Yearly' : 'Quarterly'})`
                : accessState === 'COMPLIMENTARY_ACCESS'
                  ? 'Complimentary Pro Access'
                  : 'Read-Only Mode Active (Trial / Subscription Expired)'}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: '4px' }}>
            Existing trading records are never deleted and remain viewable &amp; exportable at all times.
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
              YEARLY PRO
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
              <span style={{ fontSize: '1.25rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                ₹{computed.yearlyPriceInr.toLocaleString('en-IN')}
              </span>
              <span style={{ fontSize: '0.8rem', textDecoration: 'line-through', opacity: 0.7, fontVariantNumeric: 'tabular-nums' }}>
                ₹{computed.regularAnnualEquivalentInr.toLocaleString('en-IN')}
              </span>
            </div>
            <div style={{ fontSize: '0.72rem', opacity: 0.85 }}>
              {computed.yearlyMonths} Months • Save ₹{computed.yearlySavingsInr.toLocaleString('en-IN')} ({computed.yearlySavingsPercent}%)
            </div>
          </button>
        </div>

        {/* Upcoming Start & Expiry Date Preview */}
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
            <span>Upcoming Validity Schedule ({schedulePreview.months} Calendar Months)</span>
          </div>
          <div>
            Start Date: <strong>{formatDateIn(schedulePreview.startsAt)}</strong> &nbsp;→&nbsp; Expiry Date:{' '}
            <strong>{formatDateIn(schedulePreview.endsAt)}</strong>
          </div>
          {schedulePreview.isEarlyTrialPurchase && (
            <div style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>
              Your remaining {schedulePreview.preservedTrialDays} trial day{schedulePreview.preservedTrialDays === 1 ? '' : 's'} are preserved — paid access starts automatically after your trial ends.
            </div>
          )}
          {schedulePreview.isRenewalExtension && (
            <div style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>
              Your existing paid validity is preserved and extended by {schedulePreview.months} calendar months.
            </div>
          )}
        </div>

        {/* Highlights */}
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
              placeholder="Coupon code (e.g. LAUNCH20)"
              style={{ width: '100%', paddingLeft: '32px' }}
            />
          </div>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={handleApplyCoupon}>
            Apply Coupon
          </button>
        </div>

        <small style={{ color: 'var(--muted)' }}>
          One-time payment via Razorpay (UPI, Cards, Net Banking). Manual renewal — no automatic debit.
        </small>

        {/* Pay CTA */}
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || quote.paymentGatewayEnabled === false || (!!couponInput.trim() && !appliedCoupon)}
          onClick={handleRazorpayCheckout}
          style={{ width: '100%', padding: '12px', fontSize: '0.94rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
          <span>
            {quote.paymentGatewayEnabled === false ? 'Payments unavailable' : busy ? 'Starting Razorpay Checkout...' : `Pay ₹${finalPrice.toLocaleString('en-IN')} with Razorpay`}
          </span>
        </button>
      </div>
    </div>
  );
}
