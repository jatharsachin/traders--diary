import { actor, checked, db, serve } from "../_shared/billing.ts";

serve(async (req) => {
  const userId = await actor(req);
  const client = db();
  const role = checked(await client.rpc("td_role", { uid: userId }));
  const staff = role === "owner" || role === "admin";
  const sub = checked(
    await client.from("subscriptions")
      .select("plan,status,trial_ends_at,current_period_end").eq(
        "user_id",
        userId,
      ).single(),
  );
  const isPro = staff ||
    Boolean(checked(await client.rpc("is_user_pro", { uid: userId })));
  return {
    userId,
    isPro,
    plan: isPro ? "pro" : "free",
    status: staff ? "active" : sub.status,
    trialEndsAt: sub.trial_ends_at,
    currentPeriodEnd: staff ? null : sub.current_period_end,
    canViewExistingData: true,
    canExportOwnData: true,
  };
});
