import { useState } from 'react';
import { X, Crown, Check, ShieldCheck, TicketPercent, Repeat, Loader2 } from 'lucide-react';
import { SAAS_PLANS, getTrialDaysRemaining, isProEntitled } from '../utils/subscriptionEntitlements';
import {
  applyCouponDiscount,
  loadRazorpayCheckoutScript,
  type ExtendedSubscriptionSnapshot,
} from '../utils/subscriptionFlow';
import { loadAdminSaaSState } from '../utils/adminSaaS';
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
  const [autopayEnabled, setAutopayEnabled] = useState(true);
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const basePrice = billingCycle === 'yearly' ? SAAS_PLANS.pro.yearlyInr : SAAS_PLANS.pro.quarterlyInr;
  const finalPrice = appliedCoupon
    ? applyCouponDiscount(basePrice, appliedCoupon.discountType, appliedCoupon.discountValue)
    : basePrice;
  const trialDaysLeft = getTrialDaysRemaining(subscription);
  const proActive = isProEntitled(subscription);

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const adminState = loadAdminSaaSState();
    const match = adminState.coupons.find((c) => c.code === code && c.isActive);
    if (!match) {
      toast.error('Invalid or inactive coupon code.');
      setAppliedCoupon(null);
      return;
    }
    setAppliedCoupon({
      code: match.code,
      discountType: match.discountType,
      discountValue: match.discountValue,
    });
    toast.success(`Coupon ${match.code} applied!`);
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
          autopay: autopayEnabled,
        },
      });
      if (orderErr || !orderData?.orderId || !orderData?.keyId) {
        throw new Error(orderErr?.message || 'Razorpay checkout is not configured yet on this Supabase project.');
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
        description: billingCycle === 'yearly' ? 'Pro Plan — Yearly' : 'Pro Plan — Quarterly (3 Months)',
        order_id: orderData.orderId,
        prefill: { email: userEmail || '' },
        theme: { color: '#10b981' },
        handler: async (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
          const { data: verifyData, error: verifyErr } = await client.functions.invoke('verify-razorpay-payment', {
            body: {
              ...response,
              billingCycle,
              amountPaise: orderData.amountPaise,
              autopayEnabled,
            },
          });
          if (verifyErr || !verifyData?.verified) {
            toast.error('Payment verification failed. Contact support with your payment ID.');
            return;
          }
          onSubscriptionUpdated({
            plan: 'pro',
            status: 'active',
            billingCycle,
            currentPeriodEnd: verifyData.currentPeriodEnd,
            autopayEnabled,
          });
          toast.success('Pro subscription activated!');
          onClose();
        },
      });
      rzp.open();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Unable to start Razorpay payment.');
    } finally {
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
              ? `1-Month Free Pro Trial (${trialDaysLeft} days remaining)`
              : proActive
                ? `Pro Active (${subscription.billingCycle === 'yearly' ? 'Yearly' : 'Quarterly'})`
                : 'Free Plan (Up to 30 trades/month, 1 broker)'}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: '4px' }}>
            After expiry, you stay on Free Plan — your old trades &amp; data are never deleted and remain exportable.
          </div>
        </div>

        {/* Plan Selector */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <button
            type="button"
            onClick={() => setBillingCycle('quarterly')}
            className={billingCycle === 'quarterly' ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ padding: '12px', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', height: 'auto' }}
          >
            <div style={{ fontSize: '0.76rem', opacity: 0.85 }}>Quarterly (3 Months)</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>₹{SAAS_PLANS.pro.quarterlyInr}</div>
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle('yearly')}
            className={billingCycle === 'yearly' ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ padding: '12px', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', height: 'auto' }}
          >
            <div style={{ fontSize: '0.76rem', opacity: 0.85 }}>Yearly (Best Value)</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>₹{SAAS_PLANS.pro.yearlyInr.toLocaleString('en-IN')}</div>
          </button>
        </div>

        {/* Highlights */}
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px', fontSize: '0.82rem' }}>
          {SAAS_PLANS.pro.features.map((f) => (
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
              onChange={(e) => setCouponInput(e.target.value)}
              placeholder="Coupon code (e.g. LAUNCH20)"
              style={{ width: '100%', paddingLeft: '32px' }}
            />
          </div>
          <button type="button" className="btn btn-secondary" onClick={handleApplyCoupon}>
            Apply Coupon
          </button>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', cursor: 'pointer' }}>
          <input type="checkbox" checked={autopayEnabled} onChange={(e) => setAutopayEnabled(e.target.checked)} />
          <Repeat size={14} color="var(--accent)" />
          <span>Enable Renewal Reminders &amp; AutoPay preference (cancel anytime)</span>
        </label>

        {/* Pay CTA */}
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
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
