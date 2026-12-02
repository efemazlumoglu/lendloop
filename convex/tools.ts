import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { categoryValidator, conditionValidator } from "./schema";
import { requireActor } from "./lib/auth";
import { loansForTool, toolAvailability } from "./lib/availability";
import {
  assertPolicy,
  canAdminRemoveTool,
  canCreateTool,
  canDeleteOwnTool,
  canEditTool,
} from "./lib/policy";
import { parseToolFields } from "./lib/validation";
import { todayUtc } from "./lib/dates";

export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const today = todayUtc();
    const tools = await ctx.db.query("tools").collect();
    const available = [];
    for (const tool of tools) {
      if (tool.removedAt) continue;
      const loans = await loansForTool(ctx, tool._id);
      const { availability } = toolAvailability(loans, today);
      if (availability !== "available") continue;
      available.push({
        name: tool.name,
        category: tool.category,
      });
    }
    available.sort((a, b) => a.name.localeCompare(b.name));
    return available;
  },
});

export const list = query({
  args: {
    category: v.optional(categoryValidator),
  },
  handler: async (ctx, args) => {
    const { user } = await requireActor(ctx);
    const today = todayUtc();
    const tools = args.category
      ? await ctx.db
          .query("tools")
          .withIndex("by_category", (q) => q.eq("category", args.category!))
          .collect()
      : await ctx.db.query("tools").collect();

    const results = [];
    for (const tool of tools) {
      if (tool.removedAt) continue;
      const owner = await ctx.db.get(tool.ownerId);
      if (!owner) continue;
      const loans = await loansForTool(ctx, tool._id);
      const availability = toolAvailability(loans, today);
      results.push({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        availability: availability.availability,
        onLoanUntil: availability.onLoanUntil,
        ownerFirstName: owner.firstName,
        trustedLender: owner.trustedLender,
        isOwn: tool.ownerId === user._id,
      });
    }
    results.sort((a, b) => a.name.localeCompare(b.name));
    return results;
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireActor(ctx);
    const today = todayUtc();
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();

    const results = [];
    for (const tool of tools) {
      if (tool.removedAt) continue;
      const loans = await loansForTool(ctx, tool._id);
      const availability = toolAvailability(loans, today);
      const pending = loans.filter((loan) => loan.status === "pending").length;
      results.push({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        availability: availability.availability,
        onLoanUntil: availability.onLoanUntil,
        pendingCount: pending,
      });
    }
    results.sort((a, b) => a.name.localeCompare(b.name));
    return results;
  },
});

export const get = query({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const { user } = await requireActor(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.removedAt) return null;
    const owner = await ctx.db.get(tool.ownerId);
    if (!owner) return null;
    const loans = await loansForTool(ctx, tool._id);
    const availability = toolAvailability(loans, todayUtc());
    const booked = loans
      .filter((loan) => loan.status === "approved")
      .map((loan) => ({ startDate: loan.startDate, endDate: loan.endDate }));
    return {
      _id: tool._id,
      name: tool.name,
      category: tool.category,
      condition: tool.condition,
      description: tool.description,
      availability: availability.availability,
      onLoanUntil: availability.onLoanUntil,
      ownerFirstName: owner.firstName,
      trustedLender: owner.trustedLender,
      isOwn: tool.ownerId === user._id,
      booked,
    };
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const { user, actor } = await requireActor(ctx);
    assertPolicy(canCreateTool(actor));
    const fields = parseToolFields(args);
    const now = Date.now();
    return await ctx.db.insert("tools", {
      ownerId: user._id,
      ...fields,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireActor(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      const error = new Error("That listing is not on the board.");
      error.name = "NOT_FOUND";
      throw error;
    }
    assertPolicy(canEditTool(actor, { ownerId: tool.ownerId, removedAt: tool.removedAt }));
    const fields = parseToolFields(args);
    await ctx.db.patch(args.toolId, { ...fields, updatedAt: Date.now() });
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const { actor } = await requireActor(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.removedAt) {
      const error = new Error("That listing is not on the board.");
      error.name = "NOT_FOUND";
      throw error;
    }
    assertPolicy(
      canDeleteOwnTool(actor, { ownerId: tool.ownerId, removedAt: tool.removedAt }),
    );
    await ctx.db.patch(args.toolId, { removedAt: Date.now(), updatedAt: Date.now() });
  },
});

export const adminRemove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const { actor } = await requireActor(ctx);
    assertPolicy(canAdminRemoveTool(actor));
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.removedAt) {
      const error = new Error("That listing is not on the board.");
      error.name = "NOT_FOUND";
      throw error;
    }
    await ctx.db.patch(args.toolId, { removedAt: Date.now(), updatedAt: Date.now() });
  },
});

export const listAllAdmin = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireActor(ctx);
    assertPolicy(canAdminRemoveTool(actor));
    const tools = await ctx.db.query("tools").collect();
    const results = [];
    for (const tool of tools) {
      if (tool.removedAt) continue;
      const owner = await ctx.db.get(tool.ownerId);
      results.push({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        ownerFirstName: owner?.firstName ?? "Unknown",
        ownerId: tool.ownerId,
        trustedLender: owner?.trustedLender ?? false,
      });
    }
    results.sort((a, b) => a.name.localeCompare(b.name));
    return results;
  },
});
