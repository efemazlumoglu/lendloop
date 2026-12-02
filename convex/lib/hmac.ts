const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function hmacSha256(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(payload),
  );
  return toHex(signature);
}

export function canonicalPayload(timestamp: string, rawBody: string): string {
  return `${timestamp}.${rawBody}`;
}

export async function signBody(
  secret: string,
  timestamp: string,
  rawBody: string,
): Promise<string> {
  const digest = await hmacSha256(secret, canonicalPayload(timestamp, rawBody));
  return `sha256=${digest}`;
}

export function timingSafeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let i = 0; i < left.length; i += 1) {
    mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return mismatch === 0;
}

export async function verifySignature(args: {
  secret: string;
  timestamp: string;
  rawBody: string;
  signature: string;
  now?: number;
  maxSkewMs?: number;
}): Promise<{ ok: true } | { ok: false; reason: string }> {
  const now = args.now ?? Date.now();
  const maxSkewMs = args.maxSkewMs ?? 5 * 60 * 1000;
  const timestampMs = Number(args.timestamp);
  if (!Number.isFinite(timestampMs)) {
    return { ok: false, reason: "timestamp is not a number" };
  }
  if (Math.abs(now - timestampMs) > maxSkewMs) {
    return { ok: false, reason: "timestamp is outside the allowed window" };
  }

  const expected = await signBody(args.secret, args.timestamp, args.rawBody);
  const given = args.signature.trim();
  if (!timingSafeEqual(expected, given)) {
    return { ok: false, reason: "signature mismatch" };
  }
  return { ok: true };
}

export function parseSignatureHeader(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (trimmed.startsWith("sha256=")) return trimmed;
  return `sha256=${trimmed}`;
}
