import { v } from "convex/values";
import {
  internalAction,
  internalMutation,
  internalQuery,
} from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { signBody } from "./lib/hmac";

const MAX_ATTEMPTS = 5;

function backoffMs(attempt: number): number {
  return Math.min(30_000, 1_000 * 2 ** (attempt - 1));
}

export const enqueue = internalMutation({
  args: {
    loanId: v.id("loans"),
    type: v.string(),
    payload: v.string(),
  },
  handler: async (ctx, args) => {
    const eventId = `${args.loanId}:${args.type}:${Date.now()}`;
    const existing = await ctx.db
      .query("outbox")
      .withIndex("by_eventId", (q) => q.eq("eventId", eventId))
      .unique();
    if (existing) return existing._id;

    const outboxId = await ctx.db.insert("outbox", {
      eventId,
      type: args.type,
      loanId: args.loanId,
      payload: args.payload,
      status: "pending",
      attempts: 0,
      createdAt: Date.now(),
    });
    await ctx.scheduler.runAfter(0, internal.notifications.deliver, {
      outboxId,
      attempt: 1,
    });
    return outboxId;
  },
});

export const getOutbox = internalQuery({
  args: { outboxId: v.id("outbox") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.outboxId);
  },
});

export const markOutbox = internalMutation({
  args: {
    outboxId: v.id("outbox"),
    status: v.union(
      v.literal("pending"),
      v.literal("delivered"),
      v.literal("failed"),
      v.literal("skipped"),
    ),
    attempts: v.number(),
    lastError: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.outboxId);
    if (!row) return;
    await ctx.db.patch(args.outboxId, {
      status: args.status,
      attempts: args.attempts,
      lastError: args.lastError,
      deliveredAt:
        args.status === "delivered" || args.status === "skipped"
          ? Date.now()
          : row.deliveredAt,
    });

    if (args.status === "delivered" || args.status === "skipped") {
      const summary =
        args.status === "skipped"
          ? "Request notice skipped (webhook not configured)"
          : "Request notice sent";
      const dedupeKey = `request:${row.eventId}`;
      const existing = await ctx.db
        .query("automationEvents")
        .withIndex("by_dedupeKey", (q) => q.eq("dedupeKey", dedupeKey))
        .unique();
      if (!existing) {
        await ctx.db.insert("automationEvents", {
          loanId: row.loanId,
          kind: "request_notification",
          outcome: args.status === "skipped" ? "skipped" : "sent",
          dedupeKey,
          summary,
          createdAt: Date.now(),
        });
      }
    }
  },
});

export const recordReminder = internalMutation({
  args: {
    loanId: v.id("loans"),
    reminderKey: v.string(),
    outcome: v.union(
      v.literal("sent"),
      v.literal("failed"),
      v.literal("skipped"),
    ),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("automationEvents")
      .withIndex("by_dedupeKey", (q) => q.eq("dedupeKey", args.reminderKey))
      .unique();
    if (existing) {
      return { duplicate: true, id: existing._id };
    }
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      const error = new Error("Unknown loan.");
      error.name = "NOT_FOUND";
      throw error;
    }
    const summary =
      args.outcome === "sent"
        ? "Overdue reminder sent"
        : args.outcome === "failed"
          ? "Overdue reminder failed"
          : "Overdue reminder skipped";
    const id = await ctx.db.insert("automationEvents", {
      loanId: args.loanId,
      kind: "overdue_reminder",
      outcome: args.outcome,
      dedupeKey: args.reminderKey,
      summary,
      createdAt: Date.now(),
    });
    return { duplicate: false, id };
  },
});

export const listForLoan = internalQuery({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", args.loanId))
      .collect();
  },
});

export const deliver = internalAction({
  args: {
    outboxId: v.id("outbox"),
    attempt: v.number(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.runQuery(internal.notifications.getOutbox, {
      outboxId: args.outboxId,
    });
    if (!row || row.status === "delivered" || row.status === "skipped") {
      return;
    }

    const webhookUrl = process.env.N8N_WEBHOOK_URL;
    const secret = process.env.LENDLOOP_SHARED_SECRET;
    if (!webhookUrl || !secret) {
      await ctx.runMutation(internal.notifications.markOutbox, {
        outboxId: args.outboxId,
        status: "skipped",
        attempts: args.attempt,
        lastError: "N8N_WEBHOOK_URL or LENDLOOP_SHARED_SECRET is not set",
      });
      return;
    }

    const timestamp = String(Date.now());
    const signature = await signBody(secret, timestamp, row.payload);

    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-lendloop-timestamp": timestamp,
          "x-lendloop-signature": signature,
        },
        body: row.payload,
      });
      if (!response.ok) {
        throw new Error(`Webhook responded ${response.status}`);
      }
      await ctx.runMutation(internal.notifications.markOutbox, {
        outboxId: args.outboxId,
        status: "delivered",
        attempts: args.attempt,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Webhook failed";
      const failed = args.attempt >= MAX_ATTEMPTS;
      await ctx.runMutation(internal.notifications.markOutbox, {
        outboxId: args.outboxId,
        status: failed ? "failed" : "pending",
        attempts: args.attempt,
        lastError: message,
      });
      if (!failed) {
        await ctx.scheduler.runAfter(
          backoffMs(args.attempt),
          internal.notifications.deliver,
          {
            outboxId: args.outboxId as Id<"outbox">,
            attempt: args.attempt + 1,
          },
        );
      }
    }
  },
});
