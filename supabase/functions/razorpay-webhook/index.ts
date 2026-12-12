// Supabase Edge Function: Razorpay Webhook Verification & Subscription Activation
// Deploy to commercial Supabase project with secrets:
//   RAZORPAY_WEBHOOK_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const encoder = new TextEncoder();

async function verifyRazorpaySignature(body: string, signature: string, secret: string): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(body));
  const expectedHex = Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  if (expectedHex.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expectedHex.length; i += 1) {
    diff |= expectedHex.charCodeAt(i) ^ signature.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!webhookSecret || !supabaseUrl || !serviceKey) {
    return new Response('Server misconfigured', { status: 500 });
  }

  const signature = req.headers.get('x-razorpay-signature') || '';
  const rawBody = await req.text();
  const isValid = await verifyRazorpaySignature(rawBody, signature, webhookSecret);
  if (!isValid) {
    return new Response('Invalid signature', { status: 401 });
  }

  const event = JSON.parse(rawBody);
  const eventId = req.headers.get('x-razorpay-event-id') || `${event.event}_${event.created_at}`;
  const supabase = createClient(supabaseUrl, serviceKey);

  // Idempotency check
  const { data: existing } = await supabase
    .from('webhook_events')
    .select('event_id')
    .eq('event_id', eventId)
    .maybeSingle();
  if (existing) {
    return new Response(JSON.stringify({ ok: true, deduplicated: true }), { status: 200 });
  }

  await supabase.from('webhook_events').insert({
    event_id: eventId,
    event_type: event.event || 'unknown',
    payload: event,
  });

  if (event.event === 'payment.captured' || event.event === 'order.paid') {
    const payment = event.payload?.payment?.entity;
    const notes = payment?.notes || {};
    const userId = notes.user_id;
    const cycle = notes.billing_cycle === 'yearly' ? 'yearly' : 'quarterly';
    if (userId && payment?.id) {
      const days = cycle === 'yearly' ? 365 : 90;
      const periodEnd = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

      await supabase.from('payments').upsert({
        user_id: userId,
        razorpay_payment_id: payment.id,
        razorpay_order_id: payment.order_id || null,
        amount_paise: payment.amount || (cycle === 'yearly' ? 149900 : 39900),
        currency: payment.currency || 'INR',
        plan: 'pro',
        billing_cycle: cycle,
        status: 'captured',
      });

      await supabase.from('subscriptions').upsert({
        user_id: userId,
        plan: 'pro',
        billing_cycle: cycle,
        status: 'active',
        current_period_end: periodEnd,
        updated_at: new Date().toISOString(),
      });
    }
  }

  if (event.event === 'subscription.cancelled' || event.event === 'subscription.halted') {
    const subEntity = event.payload?.subscription?.entity;
    const userId = subEntity?.notes?.user_id;
    if (userId) {
      await supabase
        .from('subscriptions')
        .update({
          plan: 'free',
          status: 'expired',
          autopay_enabled: false,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId);
    }
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
