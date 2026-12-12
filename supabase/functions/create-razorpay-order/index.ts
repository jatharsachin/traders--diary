// Supabase Edge Function: Create Razorpay Order (or AutoPay Subscription)
// Secrets required: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405, headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const razorpayKeyId = Deno.env.get('RAZORPAY_KEY_ID');
  const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET');

  if (!supabaseUrl || !anonKey || !serviceKey || !razorpayKeyId || !razorpayKeySecret) {
    return new Response(JSON.stringify({ error: 'Payment gateway not configured on server' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const authHeader = req.headers.get('Authorization') || '';
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userErr } = await userClient.auth.getUser();
  if (userErr || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const body = await req.json().catch(() => ({}));
  const billingCycle = body?.billingCycle === 'yearly' ? 'yearly' : 'quarterly';
  const couponCode = typeof body?.couponCode === 'string' ? body.couponCode.trim().toUpperCase() : '';

  const adminClient = createClient(supabaseUrl, serviceKey);

  // Authoritative server-side pricing
  const { data: pricingRow } = await adminClient
    .from('platform_pricing')
    .select('pro_quarterly_inr, pro_yearly_inr')
    .eq('id', 'default')
    .maybeSingle();

  let amountInr = billingCycle === 'yearly'
    ? Number(pricingRow?.pro_yearly_inr || 1499)
    : Number(pricingRow?.pro_quarterly_inr || 399);

  let appliedCouponId: string | null = null;
  if (couponCode) {
    const { data: cpn } = await adminClient
      .from('coupons')
      .select('id, discount_type, discount_value, max_uses, used_count, is_active, expires_at')
      .eq('code', couponCode)
      .maybeSingle();

    const notExpired = !cpn?.expires_at || Date.parse(cpn.expires_at) > Date.now();
    const underLimit = cpn?.max_uses == null || cpn.used_count < cpn.max_uses;
    if (cpn?.is_active && notExpired && underLimit) {
      if (cpn.discount_type === 'percent') {
        amountInr = Math.max(1, Math.round(amountInr * (1 - cpn.discount_value / 100)));
      } else {
        amountInr = Math.max(1, amountInr - cpn.discount_value);
      }
      appliedCouponId = cpn.id;
    }
  }

  const amountPaise = amountInr * 100;
  const authBasic = btoa(`${razorpayKeyId}:${razorpayKeySecret}`);

  const orderRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authBasic}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: 'INR',
      receipt: `tdp_${user.id.slice(0, 8)}_${Date.now()}`,
      notes: {
        user_id: user.id,
        billing_cycle: billingCycle,
        coupon_id: appliedCouponId || '',
      },
    }),
  });

  if (!orderRes.ok) {
    const errText = await orderRes.text();
    return new Response(JSON.stringify({ error: 'Razorpay order creation failed', detail: errText }), {
      status: 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const order = await orderRes.json();
  return new Response(
    JSON.stringify({
      orderId: order.id,
      amountPaise,
      amountInr,
      currency: 'INR',
      keyId: razorpayKeyId,
      billingCycle,
      appliedCouponId,
    }),
    {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});
