import {
  insertSupporter,
  jsonResponse,
  razorpayAuthHeader,
  verifyHmacSha256Hex
} from "../../lib/razorpay.js";

export async function onRequestPost({ request, env }) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET || !env.DB) {
    return jsonResponse({ error: "Payment verification environment is not configured." }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload." }, 400);
  }

  const orderId = String(body.razorpay_order_id || "").trim();
  const paymentId = String(body.razorpay_payment_id || "").trim();
  const signature = String(body.razorpay_signature || "").trim();

  if (!orderId || !paymentId || !signature) {
    return jsonResponse({ error: "Missing Razorpay payment confirmation fields." }, 400);
  }

  const valid = await verifyHmacSha256Hex(
    env.RAZORPAY_KEY_SECRET,
    `${orderId}|${paymentId}`,
    signature
  );
  if (!valid) {
    return jsonResponse({ error: "Invalid payment signature." }, 403);
  }

  // Fetch canonical amount, currency, and notes from Razorpay instead of trusting client fields.
  const paymentRes = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      headers: {
        Authorization: razorpayAuthHeader(env.RAZORPAY_KEY_ID, env.RAZORPAY_KEY_SECRET)
      }
    }
  );

  if (!paymentRes.ok) {
    return jsonResponse({ error: "Unable to confirm payment with Razorpay." }, 502);
  }

  const payment = await paymentRes.json();
  if (payment.order_id !== orderId) {
    return jsonResponse({ error: "Order mismatch on payment verification." }, 400);
  }

  if (payment.status !== "captured" && payment.status !== "authorized") {
    return jsonResponse({ error: "Payment has not been captured." }, 400);
  }

  const notes = payment.notes || {};
  await insertSupporter(env.DB, {
    paymentId: payment.id,
    orderId: payment.order_id,
    name: notes.supporter_name || body.name || "Supporter",
    github: notes.github || body.github || "",
    currency: payment.currency,
    amount: Math.round(Number(payment.amount) / 100),
    note: notes.note || body.note || "",
    createdAt: payment.created_at ? Number(payment.created_at) * 1000 : Date.now()
  });

  return jsonResponse({ ok: true });
}
