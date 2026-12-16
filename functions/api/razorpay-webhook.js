import {
  insertSupporter,
  jsonResponse,
  verifyHmacSha256Hex
} from "../../lib/razorpay.js";

export async function onRequestPost({ request, env }) {
  if (!env.RAZORPAY_WEBHOOK_SECRET || !env.DB) {
    return jsonResponse({ error: "Webhook secret or database is not configured." }, 503);
  }

  const signature = request.headers.get("X-Razorpay-Signature") || "";
  const rawBody = await request.text();

  const valid = await verifyHmacSha256Hex(env.RAZORPAY_WEBHOOK_SECRET, rawBody, signature);
  if (!valid) {
    return jsonResponse({ error: "Invalid webhook signature." }, 403);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "Invalid webhook JSON." }, 400);
  }

  if (payload.event !== "payment.captured") {
    return jsonResponse({ ok: true, ignored: payload.event || "unknown" });
  }

  const entity = payload.payload?.payment?.entity;
  if (!entity?.id) {
    return jsonResponse({ error: "Missing payment entity in webhook." }, 400);
  }

  const notes = entity.notes || {};
  await insertSupporter(env.DB, {
    paymentId: entity.id,
    orderId: entity.order_id || null,
    name: notes.supporter_name || "Supporter",
    github: notes.github || "",
    currency: entity.currency,
    amount: Math.round(Number(entity.amount) / 100),
    note: notes.note || "",
    createdAt: entity.created_at ? Number(entity.created_at) * 1000 : Date.now()
  });

  return jsonResponse({ ok: true });
}
