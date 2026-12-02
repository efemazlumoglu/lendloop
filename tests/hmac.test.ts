import { describe, expect, it } from "vitest";
import { signBody, timingSafeEqual, verifySignature } from "../convex/lib/hmac";
import { authorizeAutomationRequest } from "../convex/lib/httpAuth";

const secret = "test-shared-secret-value";

describe("HMAC signing", () => {
  it("accepts a fresh signature and rejects a tampered body", async () => {
    const timestamp = String(Date.now());
    const body = JSON.stringify({ loanId: "loans_1", reminderKey: "loans_1:2026-01-01" });
    const signature = await signBody(secret, timestamp, body);

    await expect(
      verifySignature({ secret, timestamp, rawBody: body, signature }),
    ).resolves.toEqual({ ok: true });

    const tampered = await verifySignature({
      secret,
      timestamp,
      rawBody: body.replace("loans_1", "loans_2"),
      signature,
    });
    expect(tampered.ok).toBe(false);
  });

  it("rejects a timestamp outside the window", async () => {
    const timestamp = String(Date.now() - 10 * 60 * 1000);
    const body = "{}";
    const signature = await signBody(secret, timestamp, body);
    const result = await verifySignature({ secret, timestamp, rawBody: body, signature });
    expect(result.ok).toBe(false);
  });
});

describe("HTTP automation auth", () => {
  it("requires the bearer secret even for unsigned GET-style calls", async () => {
    const request = new Request("https://example.convex.site/overdue-loans", {
      headers: { authorization: "Bearer wrong" },
    });
    const result = await authorizeAutomationRequest({
      request,
      rawBody: "",
      sharedSecret: secret,
      requireSignature: false,
    });
    expect(result.ok).toBe(false);
  });

  it("accepts a signed write-back with matching bearer and HMAC", async () => {
    const body = JSON.stringify({
      loanId: "loans_1",
      reminderKey: "loans_1:2026-01-01",
      outcome: "sent",
    });
    const timestamp = String(Date.now());
    const signature = await signBody(secret, timestamp, body);
    const request = new Request("https://example.convex.site/reminders", {
      method: "POST",
      headers: {
        authorization: `Bearer ${secret}`,
        "x-lendloop-timestamp": timestamp,
        "x-lendloop-signature": signature,
      },
      body,
    });
    const result = await authorizeAutomationRequest({
      request,
      rawBody: body,
      sharedSecret: secret,
      requireSignature: true,
    });
    expect(result).toEqual({ ok: true });
  });
});

describe("timingSafeEqual", () => {
  it("returns false for different lengths without throwing", () => {
    expect(timingSafeEqual("abc", "ab")).toBe(false);
    expect(timingSafeEqual("abc", "abc")).toBe(true);
  });
});
