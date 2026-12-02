import type { LoanStatus, Role } from "./constants";

export type Actor = {
  id: string;
  role: Role;
};

export type ToolRecord = {
  ownerId: string;
  removedAt?: number;
};

export type LoanRecord = {
  borrowerId: string;
  status: LoanStatus;
};

export type PolicyDecision =
  | { ok: true }
  | { ok: false; code: string; message: string };

function deny(code: string, message: string): PolicyDecision {
  return { ok: false, code, message };
}

const ALLOWED: PolicyDecision = { ok: true };

export function canCreateTool(actor: Actor): PolicyDecision {
  if (!actor.id) return deny("UNAUTHENTICATED", "Sign in to list a tool.");
  return ALLOWED;
}

export function canEditTool(actor: Actor, tool: ToolRecord): PolicyDecision {
  if (tool.removedAt) return deny("NOT_FOUND", "That listing is no longer on the board.");
  if (actor.role === "admin") return ALLOWED;
  if (actor.id === tool.ownerId) return ALLOWED;
  return deny("FORBIDDEN", "You can only edit your own listings.");
}

export function canDeleteOwnTool(actor: Actor, tool: ToolRecord): PolicyDecision {
  if (tool.removedAt) return deny("NOT_FOUND", "That listing is no longer on the board.");
  if (actor.id === tool.ownerId) return ALLOWED;
  return deny("FORBIDDEN", "You can only delete your own listings.");
}

export function canAdminRemoveTool(actor: Actor): PolicyDecision {
  if (actor.role === "admin") return ALLOWED;
  return deny("FORBIDDEN", "Only an admin can remove someone else's listing.");
}

export function canCreateLoan(actor: Actor, tool: ToolRecord): PolicyDecision {
  if (tool.removedAt) {
    return deny("NOT_FOUND", "That listing is no longer on the board.");
  }
  if (actor.id === tool.ownerId) {
    return deny("FORBIDDEN", "You cannot borrow a tool you listed.");
  }
  return ALLOWED;
}

export function canDecideLoan(actor: Actor, tool: ToolRecord): PolicyDecision {
  if (actor.id === tool.ownerId) return ALLOWED;
  return deny("FORBIDDEN", "Only the owner can approve or decline this request.");
}

export function canMarkReturned(actor: Actor, tool: ToolRecord): PolicyDecision {
  if (actor.id === tool.ownerId) return ALLOWED;
  return deny("FORBIDDEN", "Only the owner can mark this loan returned.");
}

export function canCancelLoan(actor: Actor, loan: LoanRecord): PolicyDecision {
  if (actor.id !== loan.borrowerId) {
    return deny("FORBIDDEN", "Only the borrower can withdraw this request.");
  }
  if (loan.status !== "pending" && loan.status !== "approved") {
    return deny("CONFLICT", "This request can no longer be withdrawn.");
  }
  return ALLOWED;
}

export function canViewAllLoans(actor: Actor): PolicyDecision {
  if (actor.role === "admin") return ALLOWED;
  return deny("FORBIDDEN", "Only an admin can view every loan.");
}

export function canSetTrustedLender(actor: Actor): PolicyDecision {
  if (actor.role === "admin") return ALLOWED;
  return deny("FORBIDDEN", "Only an admin can mark a trusted lender.");
}

export function assertPolicy(decision: PolicyDecision): void {
  if (!decision.ok) {
    const error = new Error(decision.message);
    error.name = decision.code;
    throw error;
  }
}
