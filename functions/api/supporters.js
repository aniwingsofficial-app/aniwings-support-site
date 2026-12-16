import { formatSupporterDate, jsonResponse } from "../../lib/razorpay.js";

export async function onRequestGet({ env }) {
  if (!env.DB) {
    return jsonResponse([]);
  }

  try {
    const { results } = await env.DB.prepare(
      `SELECT payment_id, name, github, currency, amount, note, created_at
       FROM supporters
       ORDER BY created_at DESC
       LIMIT 100`
    ).all();

    const supporters = (results || []).map((row) => ({
      id: row.payment_id,
      name: row.name,
      github: row.github || "",
      currency: row.currency,
      amount: Number(row.amount),
      date: formatSupporterDate(Number(row.created_at)),
      note: row.note || "",
      timestamp: Number(row.created_at)
    }));

    return jsonResponse(supporters);
  } catch {
    return jsonResponse([]);
  }
}
