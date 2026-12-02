import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { authorizeAutomationRequest } from "./lib/httpAuth";
import type { Id } from "./_generated/dataModel";

const http = httpRouter();

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

async function requireAutomation(request: Request, rawBody: string, signed: boolean) {
  const secret = process.env.LENDLOOP_SHARED_SECRET ?? "";
  return await authorizeAutomationRequest({
    request,
    rawBody,
    sharedSecret: secret,
    requireSignature: signed,
  });
}

http.route({
  path: "/overdue-loans",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const auth = await requireAutomation(request, "", false);
    if (!auth.ok) return json({ error: auth.error }, auth.status);
    const loans = await ctx.runQuery(internal.loans.listOverdueForAutomation, {});
    return json({ loans });
  }),
});

http.route({
  path: "/reminders",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    const auth = await requireAutomation(request, rawBody, true);
    if (!auth.ok) return json({ error: auth.error }, auth.status);

    let parsed: {
      loanId?: string;
      reminderKey?: string;
      outcome?: "sent" | "failed" | "skipped";
    };
    try {
      parsed = JSON.parse(rawBody) as typeof parsed;
    } catch {
      return json({ error: "Body must be JSON." }, 400);
    }

    if (!parsed.loanId || !parsed.reminderKey || !parsed.outcome) {
      return json({ error: "loanId, reminderKey and outcome are required." }, 400);
    }
    if (!["sent", "failed", "skipped"].includes(parsed.outcome)) {
      return json({ error: "outcome must be sent, failed or skipped." }, 400);
    }

    try {
      const result = await ctx.runMutation(internal.notifications.recordReminder, {
        loanId: parsed.loanId as Id<"loans">,
        reminderKey: parsed.reminderKey,
        outcome: parsed.outcome,
      });
      return json({ ok: true, ...result });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Write-back failed.";
      return json({ error: message }, 400);
    }
  }),
});

export default http;
