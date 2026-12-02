import { describe, expect, it } from "vitest";
import {
  assertPolicy,
  canAdminRemoveTool,
  canCancelLoan,
  canCreateLoan,
  canDecideLoan,
  canDeleteOwnTool,
  canEditTool,
  canMarkReturned,
  canSetTrustedLender,
  canViewAllLoans,
} from "../convex/lib/policy";

const member = { id: "user_maya", role: "member" as const };
const other = { id: "user_jordan", role: "member" as const };
const admin = { id: "user_sam", role: "admin" as const };
const mayaTool = { ownerId: "user_maya" };

describe("listing policy", () => {
  it("lets a member edit and delete only their own tool", () => {
    expect(canEditTool(member, mayaTool).ok).toBe(true);
    expect(canDeleteOwnTool(member, mayaTool).ok).toBe(true);
    expect(canEditTool(other, mayaTool).ok).toBe(false);
    expect(canDeleteOwnTool(other, mayaTool).ok).toBe(false);
  });

  it("lets an admin edit a listing but not use the member-delete path", () => {
    expect(canEditTool(admin, mayaTool).ok).toBe(true);
    expect(canDeleteOwnTool(admin, mayaTool).ok).toBe(false);
    expect(canAdminRemoveTool(admin).ok).toBe(true);
    expect(canAdminRemoveTool(member).ok).toBe(false);
  });

  it("blocks edits on a removed listing", () => {
    expect(canEditTool(member, { ...mayaTool, removedAt: 1 }).ok).toBe(false);
  });
});

describe("loan policy", () => {
  it("stops an owner borrowing their own tool", () => {
    expect(canCreateLoan(member, mayaTool).ok).toBe(false);
    expect(canCreateLoan(other, mayaTool).ok).toBe(true);
  });

  it("lets only the owner approve, decline, or mark returned", () => {
    expect(canDecideLoan(member, mayaTool).ok).toBe(true);
    expect(canDecideLoan(other, mayaTool).ok).toBe(false);
    expect(canDecideLoan(admin, mayaTool).ok).toBe(false);
    expect(canMarkReturned(member, mayaTool).ok).toBe(true);
    expect(canMarkReturned(admin, mayaTool).ok).toBe(false);
  });

  it("lets only the borrower withdraw an open request", () => {
    const pending = { borrowerId: "user_jordan", status: "pending" as const };
    expect(canCancelLoan(other, pending).ok).toBe(true);
    expect(canCancelLoan(member, pending).ok).toBe(false);
    expect(canCancelLoan(other, { ...pending, status: "returned" }).ok).toBe(false);
  });
});

describe("admin policy", () => {
  it("hides the all-loans view and trusted-lender toggle from members", () => {
    expect(canViewAllLoans(member).ok).toBe(false);
    expect(canSetTrustedLender(member).ok).toBe(false);
    expect(canViewAllLoans(admin).ok).toBe(true);
    expect(canSetTrustedLender(admin).ok).toBe(true);
  });

  it("throws the policy code when asserted", () => {
    expect(() => assertPolicy(canViewAllLoans(member))).toThrow(
      /Only an admin/,
    );
  });
});
