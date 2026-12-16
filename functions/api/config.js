import { jsonResponse } from "../../lib/razorpay.js";

export async function onRequestGet({ env }) {
  return jsonResponse({
    razorpayKeyId: env.RAZORPAY_KEY_ID || ""
  });
}
