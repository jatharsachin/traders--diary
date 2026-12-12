import { createClient } from "npm:@supabase/supabase-js@2.108.2";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
export const env = (name: string) => {
  const value = Deno.env.get(name);
  if (!value) throw Error("Missing server configuration");
  return value;
};
export const db = () =>
  createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
export function checked<T>(
  { data, error }: { data: T; error: unknown },
): NonNullable<T> {
  if (error || data == null) throw Error("Database operation failed");
  return data;
}
export async function actor(req: Request, admin = false) {
  const client = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    global: {
      headers: { Authorization: req.headers.get("authorization") || "" },
    },
  });
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) {
    throw new Response("Unauthorized", { status: 401, headers });
  }
  if (
    !checked(await client.rpc("td_session_ok")) ||
    (admin && (await client.rpc("td_require_admin")).error)
  ) {
    throw new Response("Access denied", { status: 403, headers });
  }
  return user.id;
}
export function serve(fn: (req: Request) => Promise<unknown>) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers });
    if (req.method !== "POST") {
      return new Response("Method not allowed", { status: 405, headers });
    }
    try {
      return Response.json(await fn(req), { headers });
    } catch (err) {
      if (err instanceof Response) return err;
      return Response.json({
        error:
          "Unable to complete billing request. Check payment history before retrying.",
      }, { status: 500, headers });
    }
  });
}
export async function razor(path: string, body?: unknown) {
  const auth = btoa(env("RAZORPAY_KEY_ID") + ":" + env("RAZORPAY_KEY_SECRET"));
  const response = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Basic " + auth,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error("Provider request failed");
  return await response.json();
}
export async function signed(raw: string, signature: string, secret: string) {
  if (!/^[0-9a-f]{64}$/i.test(signature)) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify(
    "HMAC",
    key,
    Uint8Array.from(signature.match(/../g)!, (h) => parseInt(h, 16)),
    encoder.encode(raw),
  );
}
export async function capture(
  orderId: string,
  paymentId: string,
  uid?: string,
  eventId?: string,
) {
  if (
    !/^pay_[a-zA-Z0-9]+$/.test(paymentId) ||
    !/^order_[a-zA-Z0-9]+$/.test(orderId)
  ) throw Error("Invalid identifiers");
  const client = db();
  const order = checked(
    await client.from("payment_orders").select("*").eq("order_id", orderId)
      .single(),
  );
  if (uid && order.user_id !== uid) throw Error("Order mismatch");
  const p = await razor("payments/" + paymentId);
  if (
    p.id !== paymentId || p.order_id !== orderId || p.currency !== "INR" ||
    p.amount !== order.amount_paise || p.status !== "captured" || !p.captured
  ) {
    throw Error("Unconfirmed payment");
  }
  const currentPeriodEnd = checked(
    await client.rpc("td_capture", {
      p_order: orderId,
      p_payment: paymentId,
      p_amount: p.amount,
      p_uid: order.user_id,
      p_event: eventId || null,
    }),
  );
  return { verified: true, currentPeriodEnd, billingCycle: order.cycle };
}
export async function syncRefund(payment: string, id: string) {
  if (!/^rfnd_[a-zA-Z0-9]+$/.test(id)) throw Error("Invalid refund ID");
  const refund = await razor("refunds/" + id);
  if (
    refund.id !== id || refund.payment_id !== payment ||
    refund.currency !== "INR"
  ) throw Error("Refund mismatch");
  const { error } = await db().rpc("td_refund", {
    p_payment: payment,
    p_id: id,
    p_status: refund.status,
    p_amount: refund.amount,
  });
  if (error) throw error;
  return { status: refund.status };
}
