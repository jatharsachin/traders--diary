import { capture, env, serve, signed, syncRefund } from "../_shared/billing.ts";
serve(async (req) => {
  const raw = await req.text();
  if (
    !await signed(
      raw,
      req.headers.get("x-razorpay-signature") || "",
      env("RAZORPAY_WEBHOOK_SECRET"),
    )
  ) {
    throw new Response("Invalid signature", { status: 401 });
  }
  const { event, payload } = JSON.parse(raw);
  if (["payment.captured", "order.paid"].includes(event)) {
    const p = payload.payment.entity;
    return capture(
      p.order_id,
      p.id,
      undefined,
      req.headers.get("x-razorpay-event-id") || undefined,
    );
  }
  if (["refund.processed", "refund.failed", "refund.created"].includes(event)) {
    const r = payload.refund.entity;
    return syncRefund(r.payment_id, r.id);
  }
  return { ignored: true };
});
