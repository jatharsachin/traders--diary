import {
  actor,
  checked,
  db,
  razor,
  serve,
  syncRefund,
} from "../_shared/billing.ts";
serve(async (req) => {
  const uid = await actor(req, true);
  const { paymentId, reason } = await req.json();
  const client = db();
  const order = checked(
    await client.from("payment_orders").select("*").eq("paid_id", paymentId)
      .single(),
  );
  if (order.refund_status === "processed") return { status: "processed" };
  if (order.refund_status === "pending") {
    // Reconcile a timed-out provider call without sending another refund.
    const refunds = await razor("payments/" + paymentId + "/refunds");
    const match = refunds.items?.find((r: { amount: number; status: string }) =>
      r.amount === order.amount_paise && r.status !== "failed"
    );
    return match ? syncRefund(paymentId, match.id) : { status: "pending" };
  }
  const { error } = await client.rpc("td_refund", {
    p_payment: paymentId,
    p_id: null,
    p_status: "pending",
    p_amount: order.amount_paise,
    p_actor: uid,
    p_reason: reason,
  });
  if (error) throw error;
  const r = await razor("payments/" + paymentId + "/refund", {
    amount: order.amount_paise,
    speed: "normal",
  });
  return syncRefund(paymentId, r.id);
});
