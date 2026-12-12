// Supabase Edge Function: Verify Razorpay Checkout Signature & Activate Pro Immediately
// Secrets required: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, RAZORPAY_KEY_SECRET

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const encoder = new TextEncoder();

async function hmacSha256Hex(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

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
  const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET');

  if (!supabaseUrl || !anonKey || !serviceKey || !razorpayKeySecret) {
    return new Response(JSON.stringify({ error: 'Server misconfigured' }), {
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
  const orderId = String(body?.razorpay_order_id || '');
  const paymentId = String(body?.razorpay_payment_id || '');
  const signature = String(body?.razorpay_signature || '');
  const billingCycle = body?.billingCycle === 'yearly' ? 'yearly' : 'quarterly';
  const amountPaise = Number(body?.amountPaise || (billingCycle === 'yearly' ? 149900 : 39900));
  const autopayEnabled = Boolean(body?.autopayEnabled);

  if (!orderId || !paymentId || !signature) {
    return new Response(JSON.stringify({ error: 'Missing Razorpay verification fields' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const expected = await hmacSha256Hex(`${orderId}|${paymentId}`, razorpayKeySecret);
  if (expected !== signature) {
    return new Response(JSON.stringify({ error: 'Invalid payment signature' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const adminClient = createClient(supabaseUrl, serviceKey);
  const days = billingCycle === 'yearly' ? 365 : 90;
  const periodEnd = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  await adminClient.from('payments').upsert({
    user_id: user.id,
    razorpay_payment_id: paymentId,
    razorpay_order_id: orderId,
    amount_paise: amountPaise,
    currency: 'INR',
    plan: 'pro',
    billing_cycle: billingCycle,
    status: 'captured',
  });

  await adminClient.from('subscriptions').upsert({
    user_id: user.id,
    plan: 'pro',
    billing_cycle: billingCycle,
    status: 'active',
    current_period_end: periodEnd,
    autopay_enabled: autopayEnabled,
    updated_at: new Date().toISOString(),
  });

  return new Response(
    JSON.stringify({
      verified: true,
      plan: 'pro',
      status: 'active',
      billingCycle,
      currentPeriodEnd: periodEnd,
    }),
    {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});
