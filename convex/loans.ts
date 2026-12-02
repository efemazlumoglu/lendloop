import { v } from "convex/values";
import { internalQuery, mutation, query, type MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { requireActor } from "./lib/auth";
import {
  blockingLoans,
  latestActivitySummary,
  loansForTool,
} from "./lib/availability";
import { daysBetween, isOverdue, todayUtc } from "./lib/dates";
import {
  assertPolicy,
  canCancelLoan,
  canCreateLoan,
  canDecideLoan,
  canMarkReturned,
  canViewAllLoans,
} from "./lib/policy";
import { parseLoanDates } from "./lib/validation";

async function enqueueLoanEvent(
  ctx: MutationCtx,
  args: {
    loanId: Id<"loans">;
    type: "loan.created" | "loan.status_changed";
    toolName: string;
    status: string;
    startDate: string;
    endDate: string;
    recipientRole: "owner" | "borrower";
  },
) {
  const payload = JSON.stringify({
    eventId: `${args.loanId}:${args.type}:${args.status}:${args.recipientRole}`,
    type: args.type,
    loanId: args.loanId,
    toolName: args.toolName,
    status: args.status,
    startDate: args.startDate,
    endDate: args.endDate,
    recipientRole: args.recipientRole,
  });
  await ctx.scheduler.runAfter(0, internal.notifications.enqueue, {
    loanId: args.loanId,
    type: args.type,
    payload,
  });
}

export const create = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    const { user, actor } = await requireActor(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.removedAt) {
      const error = new Error("That listing is not on the board.");
      error.name = "NOT_FOUND";
      throw error;
    }
    assertPolicy(
      canCreateLoan(actor, { ownerId: tool.ownerId, removedAt: tool.removedAt }),
    );
    const today = todayUtc();
    const { startDate, endDate } = parseLoanDates(
      args.startDate,
      args.endDate,
      today,
    );
    const existing = await loansForTool(ctx, tool._id);
    if (blockingLoans(existing, startDate, endDate).length > 0) {
      const error = new Error("Those dates overlap an approved loan.");
      error.name = "CONFLICT";
      throw error;
    }
    const alreadyOpen = existing.find(
      (loan) =>
        loan.borrowerId === user._id &&
        (loan.status === "pending" || loan.status === "approved") &&
        loan.startDate <= endDate &&
        startDate <= loan.endDate,
    );
    if (alreadyOpen) {
      const error = new Error("You already have an open request for those dates.");
      error.name = "CONFLICT";
      throw error;
    }

    const now = Date.now();
    const loanId = await ctx.db.insert("loans", {
      toolId: tool._id,
      borrowerId: user._id,
      startDate,
      endDate,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
    await enqueueLoanEvent(ctx, {
      loanId,
      type: "loan.created",
      toolName: tool.name,
      status: "pending",
      startDate,
      endDate,
      recipientRole: "owner",
    });
    return loanId;
  },
});

export const decide = mutation({
  args: {
    loanId: v.id("loans"),
    status: v.union(v.literal("approved"), v.literal("declined")),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireActor(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      const error = new Error("That request was not found.");
      error.name = "NOT_FOUND";
      throw error;
    }
    const tool = await ctx.db.get(loan.toolId);
    if (!tool || tool.removedAt) {
      const error = new Error("That listing is not on the board.");
      error.name = "NOT_FOUND";
      throw error;
    }
    assertPolicy(
      canDecideLoan(actor, { ownerId: tool.ownerId, removedAt: tool.removedAt }),
    );
    if (loan.status !== "pending") {
      const error = new Error("This request has already been decided.");
      error.name = "CONFLICT";
      throw error;
    }
    if (args.status === "approved") {
      const siblings = await loansForTool(ctx, tool._id);
      if (blockingLoans(siblings, loan.startDate, loan.endDate, loan._id).length > 0) {
        const error = new Error("Those dates overlap another approved loan.");
        error.name = "CONFLICT";
        throw error;
      }
    }
    const now = Date.now();
    await ctx.db.patch(loan._id, {
      status: args.status,
      updatedAt: now,
      decidedAt: now,
    });
    await enqueueLoanEvent(ctx, {
      loanId: loan._id,
      type: "loan.status_changed",
      toolName: tool.name,
      status: args.status,
      startDate: loan.startDate,
      endDate: loan.endDate,
      recipientRole: "borrower",
    });
  },
});

export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const { actor } = await requireActor(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      const error = new Error("That request was not found.");
      error.name = "NOT_FOUND";
      throw error;
    }
    const tool = await ctx.db.get(loan.toolId);
    if (!tool) {
      const error = new Error("That listing is not on the board.");
      error.name = "NOT_FOUND";
      throw error;
    }
    assertPolicy(
      canMarkReturned(actor, { ownerId: tool.ownerId, removedAt: tool.removedAt }),
    );
    if (loan.status !== "approved") {
      const error = new Error("Only an approved loan can be marked returned.");
      error.name = "CONFLICT";
      throw error;
    }
    const now = Date.now();
    await ctx.db.patch(loan._id, {
      status: "returned",
      updatedAt: now,
      returnedAt: now,
    });
    await enqueueLoanEvent(ctx, {
      loanId: loan._id,
      type: "loan.status_changed",
      toolName: tool.name,
      status: "returned",
      startDate: loan.startDate,
      endDate: loan.endDate,
      recipientRole: "borrower",
    });
  },
});

export const cancel = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const { actor } = await requireActor(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      const error = new Error("That request was not found.");
      error.name = "NOT_FOUND";
      throw error;
    }
    const tool = await ctx.db.get(loan.toolId);
    if (!tool) {
      const error = new Error("That listing is not on the board.");
      error.name = "NOT_FOUND";
      throw error;
    }
    assertPolicy(
      canCancelLoan(actor, { borrowerId: loan.borrowerId, status: loan.status }),
    );
    const now = Date.now();
    await ctx.db.patch(loan._id, {
      status: "cancelled",
      updatedAt: now,
    });
    await enqueueLoanEvent(ctx, {
      loanId: loan._id,
      type: "loan.status_changed",
      toolName: tool.name,
      status: "cancelled",
      startDate: loan.startDate,
      endDate: loan.endDate,
      recipientRole: "owner",
    });
  },
});

async function toLoanView(
  ctx: import("./_generated/server").QueryCtx,
  loan: import("./_generated/dataModel").Doc<"loans">,
  counterpartName: string,
) {
  const tool = await ctx.db.get(loan.toolId);
  const events = await ctx.db
    .query("automationEvents")
    .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
    .collect();
  const today = todayUtc();
  return {
    _id: loan._id,
    toolId: loan.toolId,
    toolName: tool?.name ?? "Removed listing",
    category: tool?.category ?? "other",
    status: loan.status,
    startDate: loan.startDate,
    endDate: loan.endDate,
    overdue: isOverdue(loan.status, loan.endDate, today),
    counterpartName,
    activity: latestActivitySummary(events),
  };
}

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireActor(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .collect();
    const views = [];
    for (const loan of loans) {
      const tool = await ctx.db.get(loan.toolId);
      const owner = tool ? await ctx.db.get(tool.ownerId) : null;
      views.push(await toLoanView(ctx, loan, owner?.firstName ?? "Neighbor"));
    }
    views.sort((a, b) => b.startDate.localeCompare(a.startDate));
    return views;
  },
});

export const listIncoming = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireActor(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();
    const views = [];
    for (const tool of tools) {
      if (tool.removedAt) continue;
      const loans = await loansForTool(ctx, tool._id);
      for (const loan of loans) {
        const borrower = await ctx.db.get(loan.borrowerId);
        views.push(
          await toLoanView(ctx, loan, borrower?.firstName ?? "Neighbor"),
        );
      }
    }
    views.sort((a, b) => {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (b.status === "pending" && a.status !== "pending") return 1;
      return b.startDate.localeCompare(a.startDate);
    });
    return views;
  },
});

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireActor(ctx);
    assertPolicy(canViewAllLoans(actor));
    const loans = await ctx.db.query("loans").collect();
    const views = [];
    for (const loan of loans) {
      const borrower = await ctx.db.get(loan.borrowerId);
      views.push(
        await toLoanView(ctx, loan, borrower?.firstName ?? "Neighbor"),
      );
    }
    views.sort((a, b) => b.startDate.localeCompare(a.startDate));
    return views;
  },
});

export const listOverdueForAutomation = internalQuery({
  args: {},
  handler: async (ctx) => {
    const today = todayUtc();
    const approved = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();
    const overdue = [];
    for (const loan of approved) {
      if (!isOverdue(loan.status, loan.endDate, today)) continue;
      const tool = await ctx.db.get(loan.toolId);
      if (!tool || tool.removedAt) continue;
      const reminderKey = `${loan._id}:${today}`;
      const existing = await ctx.db
        .query("automationEvents")
        .withIndex("by_dedupeKey", (q) => q.eq("dedupeKey", reminderKey))
        .unique();
      if (existing && existing.outcome === "sent") continue;
      overdue.push({
        loanId: loan._id,
        toolName: tool.name,
        endDate: loan.endDate,
        daysOverdue: daysBetween(loan.endDate, today),
        reminderKey,
      });
    }
    return overdue;
  },
});
