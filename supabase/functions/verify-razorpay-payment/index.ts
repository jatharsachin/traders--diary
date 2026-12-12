import {
  actor,
  capture,
  checked,
  db,
  env,
  serve,
  signed,
} from "../_shared/billing.ts";
serve(async (req) => {
  const uid = await actor(req);
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
    await req.json();
  const order = checked(
    await db().from("payment_orders").select("order_id").eq(
      "order_id",
      razorpay_order_id,
    ).eq("user_id", uid).single(),
  );
  if (
    !await signed(
      order.order_id + "|" + razorpay_payment_id,
      razorpay_signature,
      env("RAZORPAY_KEY_SECRET"),
    )
  ) throw Error("Invalid signature");
  return capture(order.order_id, razorpay_payment_id, uid);
});
