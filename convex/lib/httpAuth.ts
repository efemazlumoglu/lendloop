import { parseSignatureHeader, verifySignature } from "./hmac";

function header(request: Request, name: string): string | null {
  return request.headers.get(name) ?? request.headers.get(name.toLowerCase());
}

export function readBearer(request: Request): string | null {
  const authorization = header(request, "authorization");
  if (authorization?.startsWith("Bearer ")) {
    return authorization.slice("Bearer ".length).trim();
  }
  return header(request, "x-lendloop-secret");
}

export function timingSafeSecretEqual(
  provided: string | null,
  expected: string,
): boolean {
  if (!provided) return false;
  if (provided.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < provided.length; i += 1) {
    mismatch |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
}

export async function authorizeAutomationRequest(args: {
  request: Request;
  rawBody: string;
  sharedSecret: string;
  requireSignature: boolean;
}): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!args.sharedSecret) {
    return {
      ok: false,
      status: 500,
      error: "Automation secret is not configured.",
    };
  }

  const bearer = readBearer(args.request);
  if (!timingSafeSecretEqual(bearer, args.sharedSecret)) {
    return { ok: false, status: 401, error: "Invalid automation secret." };
  }

  if (!args.requireSignature) return { ok: true };

  const timestamp = header(args.request, "x-lendloop-timestamp");
  const signature = parseSignatureHeader(
    header(args.request, "x-lendloop-signature"),
  );
  if (!timestamp || !signature) {
    return {
      ok: false,
      status: 401,
      error: "Missing signature headers.",
    };
  }

  const verified = await verifySignature({
    secret: args.sharedSecret,
    timestamp,
    rawBody: args.rawBody,
    signature,
  });
  if (!verified.ok) {
    return { ok: false, status: 401, error: "Invalid signature." };
  }
  return { ok: true };
}
