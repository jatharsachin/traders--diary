import { useState, useEffect } from 'react';
import { X, Crown, Check, ShieldCheck, TicketPercent, Loader2 } from 'lucide-react';
import { SAAS_PLANS, getTrialDaysRemaining, isProEntitled } from '../utils/subscriptionEntitlements';
import {
  applyCouponDiscount,
  loadRazorpayCheckoutScript,
  type ExtendedSubscriptionSnapshot,
} from '../utils/subscriptionFlow';
import { getQuote, type Quote } from '../utils/priceQuote';
import { getSupabaseClient } from '../utils/supabaseClient';
import { toast } from '../utils/toast';

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscription: ExtendedSubscriptionSnapshot;
  userEmail?: string | null;
  onSubscriptionUpdated: (next: ExtendedSubscriptionSnapshot) => void;
}

export function SubscriptionModal({
  isOpen,
  onClose,
  subscription,
  userEmail,
  onSubscriptionUpdated,
}: SubscriptionModalProps) {
  const [billingCycle, setBillingCycle] = useState<'quarterly' | 'yearly'>('quarterly');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountType: 'percent' | 'flat_inr'; discountValue: number } | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  useEffect(() => {
    if (subscription.personal || subscription.isOwnerLifetime) return;
    let active = true;
    getQuote().then(result => {
      if (!active) return;
      setQuote(result);
      setAppliedCoupon(result.coupon);
      setCouponInput(result.coupon?.code || '');
    }).catch(() => { if (active) toast.error('Pricing unavailable. No payment will be taken.'); });
    return () => {active=false;};
  }, [subscription.personal, subscription.isOwnerLifetime]);
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  if (subscription.isOwnerLifetime || subscription.personal || !quote) return (
    <div className="modal-overlay"><div className="modal-content" style={{padding:24}}>
      <p>{subscription.isOwnerLifetime ? 'Lifetime access. No payment needed.' : 'Checkout needs verified server pricing.'}</p>
      <button className="btn btn-secondary" onClick={onClose}>Close</button>
    </div></div>
  );
  const basePrice = billingCycle === 'yearly' ? quote.proYearlyInr : quote.proQuarterlyInr;
  const finalPrice = appliedCoupon
    ? applyCouponDiscount(basePrice, appliedCoupon.discountType, appliedCoupon.discountValue)
    : basePrice;
  const trialDaysLeft = getTrialDaysRemaining(subscription);
  const proActive = isProEntitled(subscription);

  const handleApplyCoupon = async () => {
    setBusy(true);
    try {
      const updated=await getQuote(couponInput.trim().toUpperCase());
      setQuote(updated);
      setAppliedCoupon(updated.coupon);
      if (!updated.coupon) toast.error('Coupon unavailable.');
      else toast.success('Discount applied.');
    } catch { toast.error('Could not verify coupon.'); }
    finally { setBusy(false); }
  };

  const handleRazorpayCheckout = async () => {
    const client = getSupabaseClient();
    if (!client) {
      toast.error('Cloud billing is unavailable offline.');
      return;
    }
    setBusy(true);
    try {
      const { data: orderData, error: orderErr } = await client.functions.invoke('create-razorpay-order', {
        body: {
          billingCycle,
          couponCode: appliedCoupon?.code || '',
          expectedAmount: finalPrice,
        },
      });
      if (orderData?.amountPaise !== finalPrice * 100 || orderErr || !orderData?.orderId || !orderData?.keyId) {
        throw new Error('Could not confirm this price. Reopen checkout to refresh the offer.');
      }

      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded) {
        throw new Error('Could not load Razorpay Checkout script.');
      }

      const RazorpayCtor = (window as unknown as { Razorpay: new (opts: Record<string, unknown>) => { open: () => void } }).Razorpay;
      const rzp = new RazorpayCtor({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: 'INR',
        name: 'TradeDiary Pro',
        description: billingCycle === 'yearly' ? 'Pro Plan — Yearly' : 'Pro Plan — Quarterly (90 days)',
        order_id: orderData.orderId,
        prefill: { email: userEmail || '' },
        theme: { color: '#10b981' },
        modal: {ondismiss: () => setBusy(false)},
        handler: async (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
          try {
            const {data, error} = await client.functions.invoke('verify-razorpay-payment', {body: response});
            if (error || !data?.verified) throw Error('Unconfirmed');
            onSubscriptionUpdated({...subscription, plan:'pro',status:'active',billingCycle:data.billingCycle,currentPeriodEnd:data.currentPeriodEnd});
            toast.success('Pro subscription activated!');
            onClose();
          } catch {
            toast.error('Payment not confirmed. Do not pay again. Check your subscription and contact support with the payment ID.');
          } finally { setBusy(false); }
        },
      });
      rzp.open();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Unable to start Razorpay payment.');
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Subscription and Billing"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(6, 8, 13, 0.78)',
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
          width: 'min(620px, 100%)',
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
            <span>Subscription &amp; Plan</span>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onClose} style={{ padding: '6px 10px' }}>
            <X size={16} />
          </button>
        </div>

        {/* Current Plan Status */}
        <div style={{ padding: '12px 14px', borderRadius: '10px', background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>CURRENT STATUS</div>
          <div style={{ fontWeight: 700, fontSize: '0.96rem', marginTop: '3px' }}>
            {subscription.status === 'trialing' && trialDaysLeft > 0
              ? `Free Pro Trial (${trialDaysLeft} days remaining)`
              : proActive
                ? `Pro Active (${subscription.billingCycle === 'yearly' ? 'Yearly' : 'Quarterly'})`
                : `Free Plan (up to ${quote.freeMaxMonthlyTrades} trades/month, ${quote.freeMaxBrokerAccounts} broker accounts)`}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: '4px' }}>
            After expiry, you stay on Free Plan — your old trades &amp; data are never deleted and remain exportable.
          </div>
        </div>

        {/* Plan Selector */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <button
            type="button"
            disabled={busy} onClick={() => setBillingCycle('quarterly')}
            className={billingCycle === 'quarterly' ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ padding: '12px', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', height: 'auto' }}
          >
            <div style={{ fontSize: '0.76rem', opacity: 0.85 }}>Quarterly (3 Months)</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>₹{quote.proQuarterlyInr}</div>
          </button>
          <button
            type="button"
            disabled={busy} onClick={() => setBillingCycle('yearly')}
            className={billingCycle === 'yearly' ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ padding: '12px', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', height: 'auto' }}
          >
            <div style={{ fontSize: '0.76rem', opacity: 0.85 }}>Yearly (Best Value)</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>₹{quote.proYearlyInr.toLocaleString('en-IN')}</div>
          </button>
        </div>

        {/* Highlights */}
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px', fontSize: '0.82rem' }}>
          {SAAS_PLANS.pro.features.filter(f=>!f.includes('Trial')).map((f) => (
            <li key={f} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Check size={14} color="#10b981" /> <span>{f}</span>
            </li>
          ))}
        </ul>

        {/* Coupon + AutoPay */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '180px' }}>
            <TicketPercent size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
            <input
              type="text"
              className="input-field"
              value={couponInput}
              disabled={busy} onChange={(e) => {setCouponInput(e.target.value);setAppliedCoupon(null);}}
              placeholder="Coupon code (e.g. LAUNCH20)"
              style={{ width: '100%', paddingLeft: '32px' }}
            />
          </div>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={handleApplyCoupon}>
            Apply Coupon
          </button>
        </div>

        <small>One-time payment. Renew manually. No automatic debit.</small>

        {/* Pay CTA */}
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || (!!couponInput.trim() && !appliedCoupon)}
          onClick={handleRazorpayCheckout}
          style={{ width: '100%', padding: '12px', fontSize: '0.94rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
          <span>
            {busy ? 'Starting Razorpay Checkout...' : `Pay ₹${finalPrice.toLocaleString('en-IN')} with Razorpay`}
          </span>
        </button>
      </div>
    </div>
  );
}
