import { actor, checked, db, env, razor, serve } from "../_shared/billing.ts";

serve(async (req) => {
  const uid = await actor(req);
  const { billingCycle, couponCode, expectedAmount } = await req.json();
  if (!["quarterly", "yearly"].includes(billingCycle)) {
    throw Error("Invalid cycle");
  }
  const code = String(couponCode || "").trim().toUpperCase();
  const client = db();
  const pricing = checked(await client.rpc("td_pricing", { p_code: code }));
  if (pricing.paymentGatewayEnabled !== true) {
    throw Error("Payment gateway is currently disabled");
  }
  const c = pricing.coupon;
  if (code && !c) throw Error("Coupon unavailable");
  const base = billingCycle === "yearly"
    ? Number(pricing.proYearlyInr)
    : Number(pricing.proQuarterlyInr);
  if (!Number.isSafeInteger(base) || base < 1) throw Error("Invalid quote");
  const amountInr = !c ? base : Math.max(
    1,
    c.discountType === "percent"
      ? Math.round(base * (100 - c.discountValue) / 100)
      : base - c.discountValue,
  );
  if (expectedAmount !== amountInr || !Number.isSafeInteger(amountInr)) {
    throw Error("Refresh quote");
  }
  const amountPaise = amountInr * 100;
  const order = await razor("orders", {
    amount: amountPaise,
    currency: "INR",
    receipt: crypto.randomUUID(),
    notes: { product: "tradediary", cycle: billingCycle },
  });
  if (!order.id || order.amount !== amountPaise || order.currency !== "INR") {
    throw Error("Order mismatch");
  }
  const { error } = await client.rpc("td_reserve_order", {
    p_order: order.id,
    p_uid: uid,
    p_cycle: billingCycle,
    p_amount: amountPaise,
    p_code: code,
  });
  if (error) throw error;
  return {
    orderId: order.id,
    amountPaise,
    amountInr,
    currency: "INR",
    keyId: env("RAZORPAY_KEY_ID"),
    billingCycle,
  };
});
