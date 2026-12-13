import { actor, checked, db, serve } from "../_shared/billing.ts";

serve(async (req) => {
  const userId = await actor(req);
  const client = db();
  const role = checked(await client.rpc("td_role", { uid: userId }));
  const staff = role === "owner" || role === "admin";
  const sub = checked(
    await client.from("subscriptions")
      .select("plan,status,trial_ends_at,current_period_end,billing_cycle,grandfathered_access,complimentary_access")
      .eq("user_id", userId)
      .single(),
  );
  const profile = await client.from("profiles").select("is_blocked").eq("user_id", userId).single();
  const isBlocked = Boolean(profile.data?.is_blocked);
  const now = Date.now();

  let accessState = "TRIAL_EXPIRED";
  if (isBlocked) {
    accessState = "SUSPENDED";
  } else if (staff || sub.complimentary_access || sub.grandfathered_access) {
    accessState = "COMPLIMENTARY_ACCESS";
  } else if (sub.plan === "pro" && sub.status === "active") {
    accessState = sub.current_period_end && Date.parse(sub.current_period_end) > now
      ? "SUBSCRIPTION_ACTIVE"
      : "SUBSCRIPTION_EXPIRED";
  } else if (sub.status === "trialing") {
    accessState = sub.trial_ends_at && Date.parse(sub.trial_ends_at) > now
      ? "TRIAL_ACTIVE"
      : "TRIAL_EXPIRED";
  } else if (sub.plan === "pro") {
    accessState = "SUBSCRIPTION_EXPIRED";
  }

  const isPro = accessState === "COMPLIMENTARY_ACCESS" ||
    accessState === "SUBSCRIPTION_ACTIVE" ||
    accessState === "TRIAL_ACTIVE" ||
    Boolean(checked(await client.rpc("is_user_pro", { uid: userId })));

  return {
    userId,
    isPro,
    accessState,
    readOnly: !isPro,
    plan: isPro ? "pro" : "free",
    status: staff ? "active" : sub.status,
    billingCycle: sub.billing_cycle ?? null,
    trialEndsAt: sub.trial_ends_at,
    currentPeriodEnd: staff ? null : sub.current_period_end,
    canViewExistingData: !isBlocked,
    canExportOwnData: !isBlocked,
  };
});
