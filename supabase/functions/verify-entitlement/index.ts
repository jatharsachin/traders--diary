// Supabase Edge Function: Server-Side Premium Entitlement Verification
// Never trust client-side localStorage for plan gating. Verify JWT + DB row on the server.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return new Response(JSON.stringify({ error: 'Server misconfigured' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const authHeader = req.headers.get('Authorization') || '';
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser();

  if (userError || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const adminClient = createClient(supabaseUrl, serviceKey);
  const { data: sub } = await adminClient
    .from('subscriptions')
    .select('plan, status, trial_ends_at, current_period_end')
    .eq('user_id', user.id)
    .maybeSingle();

  const nowMs = Date.now();
  const isActivePro =
    sub?.plan === 'pro' &&
    sub?.status === 'active' &&
    (!sub.current_period_end || Date.parse(sub.current_period_end) > nowMs);
  const isValidTrial =
    sub?.status === 'trialing' &&
    Boolean(sub.trial_ends_at) &&
    Date.parse(sub.trial_ends_at) > nowMs;

  const isPro = Boolean(isActivePro || isValidTrial);

  return new Response(
    JSON.stringify({
      userId: user.id,
      isPro,
      plan: isPro ? 'pro' : 'free',
      status: sub?.status || 'free',
      trialEndsAt: sub?.trial_ends_at || null,
      currentPeriodEnd: sub?.current_period_end || null,
      canViewExistingData: true,
      canExportOwnData: true,
    }),
    {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});
