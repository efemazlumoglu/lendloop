import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  firstNameFromIdentity,
  requireActor,
  requireIdentity,
  resolveRole,
} from "./lib/auth";
import { assertPolicy, canSetTrustedLender, canViewAllLoans } from "./lib/policy";

export const ensure = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await requireIdentity(ctx);
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
      .unique();

    const firstName = firstNameFromIdentity(identity);
    const role = resolveRole({
      subject: identity.subject,
      email: identity.email,
    });

    if (existing) {
      const patch: { firstName?: string; role?: typeof role } = {};
      if (existing.firstName !== firstName) patch.firstName = firstName;
      if (role === "admin" && existing.role !== "admin") patch.role = "admin";
      if (Object.keys(patch).length > 0) {
        await ctx.db.patch(existing._id, patch);
      }
      return existing._id;
    }

    return await ctx.db.insert("users", {
      clerkUserId: identity.subject,
      firstName,
      role,
      trustedLender: false,
      createdAt: Date.now(),
    });
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
      .unique();
    if (!user) return null;
    return {
      _id: user._id,
      firstName: user.firstName,
      role: user.role,
      trustedLender: user.trustedLender,
    };
  },
});

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    trusted: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { actor } = await requireActor(ctx);
    assertPolicy(canSetTrustedLender(actor));
    const target = await ctx.db.get(args.userId);
    if (!target) {
      const error = new Error("That neighbor is not on the board.");
      error.name = "NOT_FOUND";
      throw error;
    }
    await ctx.db.patch(args.userId, { trustedLender: args.trusted });
  },
});

export const listLenders = query({
  args: {},
  handler: async (ctx) => {
    const { actor } = await requireActor(ctx);
    assertPolicy(canViewAllLoans(actor));
    const users = await ctx.db.query("users").collect();
    return users.map((user) => ({
      _id: user._id,
      firstName: user.firstName,
      role: user.role,
      trustedLender: user.trustedLender,
    }));
  },
});
