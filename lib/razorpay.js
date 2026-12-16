const ALLOWED_CURRENCIES = new Set(["INR", "USD"]);

export function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

export function sanitizeSupporterInput(input = {}) {
  const name = String(input.name || "").trim().slice(0, 80);
  const github = String(input.github || "")
    .trim()
    .replace(/^@+/, "")
    .replace(/[^a-zA-Z0-9-]/g, "")
    .slice(0, 39);
  const note = String(input.note || "").trim().slice(0, 280);
  return { name, github, note };
}

export function normalizeCurrency(value) {
  const code = String(value || "").trim().toUpperCase();
  return ALLOWED_CURRENCIES.has(code) ? code : null;
}

export function razorpayAuthHeader(keyId, keySecret) {
  return `Basic ${btoa(`${keyId}:${keySecret}`)}`;
}

function hexToBytes(hex) {
  if (typeof hex !== "string" || hex.length === 0 || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function verifyHmacSha256Hex(secret, message, signatureHex) {
  if (!secret || !message || !signatureHex) return false;
  const expectedBytes = hexToBytes(signatureHex.trim());
  if (!expectedBytes) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signed = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
  return constantTimeEqual(signed, expectedBytes);
}

export async function insertSupporter(db, record) {
  if (!db) {
    throw new Error("D1 database binding (DB) is not configured.");
  }

  const currency = normalizeCurrency(record.currency);
  const amount = Math.round(Number(record.amount));
  const sanitized = sanitizeSupporterInput({
    name: record.name || "Supporter",
    github: record.github,
    note: record.note
  });

  if (!currency || !Number.isFinite(amount) || amount < 1 || !sanitized.name) {
    throw new Error("Invalid supporter payment payload.");
  }

  const createdAt = Number(record.createdAt) || Date.now();

  await db
    .prepare(
      `INSERT OR IGNORE INTO supporters (payment_id, order_id, name, github, currency, amount, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      String(record.paymentId),
      record.orderId ? String(record.orderId) : null,
      sanitized.name,
      sanitized.github,
      currency,
      amount,
      sanitized.note,
      createdAt
    )
    .run();
}

export function formatSupporterDate(unixMs) {
  return new Date(unixMs).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  });
}
