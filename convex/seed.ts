import { mutation } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { materializeSeedDates, SEED_NEIGHBORS, SEED_TOOLS } from "./lib/catalog";
import { requireActor } from "./lib/auth";

export const run = mutation({
  args: {},
  handler: async (ctx) => {
    const existingTools = await ctx.db.query("tools").take(1);
    const identity = await ctx.auth.getUserIdentity();

    if (existingTools.length > 0) {
      if (!identity) {
        const error = new Error("The board already has listings.");
        error.name = "CONFLICT";
        throw error;
      }
      const { actor } = await requireActor(ctx);
      if (actor.role !== "admin") {
        const error = new Error("The board already has listings.");
        error.name = "CONFLICT";
        throw error;
      }
    }

    const userIds = new Map<string, Id<"users">>();
    for (const neighbor of SEED_NEIGHBORS) {
      const existing = await ctx.db
        .query("users")
        .withIndex("by_clerkUserId", (q) =>
          q.eq("clerkUserId", neighbor.clerkUserId),
        )
        .unique();
      if (existing) {
        userIds.set(neighbor.key, existing._id);
        continue;
      }
      const id = await ctx.db.insert("users", {
        clerkUserId: neighbor.clerkUserId,
        firstName: neighbor.firstName,
        role: neighbor.role,
        trustedLender: neighbor.trustedLender,
        createdAt: Date.now(),
      });
      userIds.set(neighbor.key, id);
    }

    const toolIds = new Map<string, Id<"tools">>();
    const now = Date.now();
    for (const tool of SEED_TOOLS) {
      const ownerId = userIds.get(tool.ownerKey);
      if (!ownerId) continue;
      const id = await ctx.db.insert("tools", {
        ownerId,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        createdAt: now,
        updatedAt: now,
      });
      toolIds.set(tool.key, id);
    }

    const loans = materializeSeedDates();
    let loanCount = 0;
    for (const loan of loans) {
      const toolId = toolIds.get(loan.toolKey);
      const borrowerId = userIds.get(loan.borrowerKey);
      if (!toolId || !borrowerId) continue;
      const createdAt = now - 86_400_000;
      await ctx.db.insert("loans", {
        toolId,
        borrowerId,
        startDate: loan.startDate,
        endDate: loan.endDate,
        status: loan.status,
        createdAt,
        updatedAt: createdAt,
        decidedAt: loan.status === "pending" ? undefined : createdAt,
        returnedAt: loan.status === "returned" ? createdAt : undefined,
      });
      loanCount += 1;
    }

    return {
      users: userIds.size,
      tools: toolIds.size,
      loans: loanCount,
    };
  },
});
