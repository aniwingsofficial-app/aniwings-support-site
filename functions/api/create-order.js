import {
  jsonResponse,
  normalizeCurrency,
  razorpayAuthHeader,
  sanitizeSupporterInput
} from "../../lib/razorpay.js";

export async function onRequestPost({ request, env }) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    return jsonResponse({ error: "Razorpay credentials are not configured on Cloudflare Pages." }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON request body." }, 400);
  }

  const currency = normalizeCurrency(body.currency);
  const majorAmount = Number(body.amount);
  const supporter = sanitizeSupporterInput(body);

  if (!supporter.name) {
    return jsonResponse({ error: "Supporter name is required." }, 400);
  }
  if (!currency) {
    return jsonResponse({ error: "Unsupported currency." }, 400);
  }
  if (!Number.isInteger(majorAmount) || majorAmount < 1 || majorAmount > 500000) {
    return jsonResponse({ error: "Amount must be a whole number between 1 and 500000." }, 400);
  }

  const orderRes = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: razorpayAuthHeader(env.RAZORPAY_KEY_ID, env.RAZORPAY_KEY_SECRET),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      amount: majorAmount * 100,
      currency,
      receipt: `aesir_${Date.now()}`,
      notes: {
        supporter_name: supporter.name,
        github: supporter.github,
        note: supporter.note
      }
    })
  });

  if (!orderRes.ok) {
    return jsonResponse({ error: "Failed to create Razorpay order." }, 502);
  }

  const order = await orderRes.json();
  return jsonResponse({
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: env.RAZORPAY_KEY_ID
  });
}
