import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Role } from "./constants";
import { assertPolicy, type Actor } from "./policy";

type Ctx = QueryCtx | MutationCtx;

function adminClerkIds(): Set<string> {
  return new Set(
    (process.env.ADMIN_CLERK_USER_IDS ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  );
}

function adminEmails(): Set<string> {
  return new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function resolveRole(identity: {
  subject: string;
  email?: string;
}): Role {
  if (adminClerkIds().has(identity.subject)) return "admin";
  if (identity.email && adminEmails().has(identity.email.toLowerCase())) {
    return "admin";
  }
  return "member";
}

export function firstNameFromIdentity(identity: {
  givenName?: string;
  nickname?: string;
  name?: string;
}): string {
  const given = identity.givenName?.trim();
  if (given) return given.slice(0, 40);
  const nick = identity.nickname?.trim();
  if (nick) return nick.slice(0, 40);
  const first = identity.name?.trim().split(/\s+/)[0];
  if (first) return first.slice(0, 40);
  return "Neighbor";
}

export async function getUserByClerkId(
  ctx: Ctx,
  clerkUserId: string,
): Promise<Doc<"users"> | null> {
  return await ctx.db
    .query("users")
    .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", clerkUserId))
    .unique();
}

export async function requireIdentity(ctx: Ctx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    const error = new Error("Sign in to continue.");
    error.name = "UNAUTHENTICATED";
    throw error;
  }
  return identity;
}

export async function requireUser(ctx: Ctx): Promise<Doc<"users">> {
  const identity = await requireIdentity(ctx);
  const user = await getUserByClerkId(ctx, identity.subject);
  if (!user) {
    const error = new Error("Your profile is not ready yet. Refresh and try again.");
    error.name = "UNAUTHENTICATED";
    throw error;
  }
  return user;
}

export function asActor(user: Doc<"users">): Actor {
  return { id: user._id, role: user.role };
}

export async function requireActor(ctx: Ctx): Promise<{
  user: Doc<"users">;
  actor: Actor;
}> {
  const user = await requireUser(ctx);
  return { user, actor: asActor(user) };
}

export function requireAdmin(user: Doc<"users">): void {
  if (user.role !== "admin") {
    const error = new Error("Only an admin can do that.");
    error.name = "FORBIDDEN";
    throw error;
  }
}

export { assertPolicy };

export type { Id };
