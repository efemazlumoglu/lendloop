import {
  materializeSeedDates,
  SEED_NEIGHBORS,
  SEED_TOOLS,
} from "@/convex/lib/catalog";
import {
  blockingLoans,
  latestActivitySummary,
  toolAvailability,
} from "@/convex/lib/availability";
import { todayUtc } from "@/convex/lib/dates";
import {
  assertPolicy,
  canAdminRemoveTool,
  canCancelLoan,
  canCreateLoan,
  canCreateTool,
  canDecideLoan,
  canDeleteOwnTool,
  canEditTool,
  canMarkReturned,
  canSetTrustedLender,
  canViewAllLoans,
  type Actor,
} from "@/convex/lib/policy";
import { parseLoanDates, parseToolFields } from "@/convex/lib/validation";
import type { Category, Condition, LoanStatus, Role } from "@/convex/lib/constants";
import type {
  AdminListing,
  BrowseTool,
  LenderRow,
  LoanView,
  Me,
  MyListing,
  PublicTool,
  ToolDetail,
  ToolInput,
} from "@/lib/types";

export type DemoUser = {
  _id: string;
  clerkUserId: string;
  firstName: string;
  role: Role;
  trustedLender: boolean;
};

export type DemoTool = {
  _id: string;
  ownerId: string;
  name: string;
  category: Category;
  condition: Condition;
  description: string;
  removedAt?: number;
};

export type DemoLoan = {
  _id: string;
  toolId: string;
  borrowerId: string;
  startDate: string;
  endDate: string;
  status: LoanStatus;
  createdAt: number;
};

export type DemoEvent = {
  _id: string;
  loanId: string;
  kind: "request_notification" | "overdue_reminder";
  outcome: "sent" | "failed" | "skipped";
  dedupeKey: string;
  summary: string;
  createdAt: number;
};

export type DemoState = {
  users: DemoUser[];
  tools: DemoTool[];
  loans: DemoLoan[];
  events: DemoEvent[];
  currentUserId: string | null;
};

function actorFor(state: DemoState): Actor {
  const user = currentUser(state);
  if (!user) {
    const error = new Error("Sign in to continue.");
    error.name = "UNAUTHENTICATED";
    throw error;
  }
  return { id: user._id, role: user.role };
}

export function currentUser(state: DemoState): DemoUser | null {
  if (!state.currentUserId) return null;
  return state.users.find((user) => user._id === state.currentUserId) ?? null;
}

function nextId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createInitialState(): DemoState {
  const users: DemoUser[] = SEED_NEIGHBORS.map((neighbor) => ({
    _id: `users_${neighbor.key}`,
    clerkUserId: neighbor.clerkUserId,
    firstName: neighbor.firstName,
    role: neighbor.role,
    trustedLender: neighbor.trustedLender,
  }));
  const byKey = Object.fromEntries(
    SEED_NEIGHBORS.map((neighbor, index) => [neighbor.key, users[index]._id]),
  );
  const tools: DemoTool[] = SEED_TOOLS.map((tool) => ({
    _id: `tools_${tool.key}`,
    ownerId: byKey[tool.ownerKey],
    name: tool.name,
    category: tool.category,
    condition: tool.condition,
    description: tool.description,
  }));
  const toolByKey = Object.fromEntries(
    SEED_TOOLS.map((tool, index) => [tool.key, tools[index]._id]),
  );
  const now = Date.now();
  const loans: DemoLoan[] = materializeSeedDates().map((loan) => ({
    _id: `loans_${loan.key}`,
    toolId: toolByKey[loan.toolKey],
    borrowerId: byKey[loan.borrowerKey],
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
    createdAt: now - 86_400_000,
  }));

  const overdue = loans.find((loan) => loan._id === "loans_overdue-saw");
  const events: DemoEvent[] = overdue
    ? [
        {
          _id: "events_seed_notice",
          loanId: overdue._id,
          kind: "request_notification",
          outcome: "sent",
          dedupeKey: `request:${overdue._id}`,
          summary: "Request notice sent",
          createdAt: now - 9 * 86_400_000,
        },
      ]
    : [];

  return {
    users,
    tools,
    loans,
    events,
    currentUserId: null,
  };
}

function loansForTool(state: DemoState, toolId: string) {
  return state.loans.filter((loan) => loan.toolId === toolId);
}

function eventsForLoan(state: DemoState, loanId: string) {
  return state.events.filter((event) => event.loanId === loanId);
}

export function listPublic(state: DemoState): PublicTool[] {
  const today = todayUtc();
  return state.tools
    .filter((tool) => !tool.removedAt)
    .filter((tool) => {
      const availability = toolAvailability(loansForTool(state, tool._id), today);
      return availability.availability === "available";
    })
    .map((tool) => ({ name: tool.name, category: tool.category }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function me(state: DemoState): Me | null {
  const user = currentUser(state);
  if (!user) return null;
  return {
    _id: user._id,
    firstName: user.firstName,
    role: user.role,
    trustedLender: user.trustedLender,
  };
}

export function listBrowse(state: DemoState, category?: Category): BrowseTool[] {
  const user = currentUser(state);
  if (!user) {
    const error = new Error("Sign in to continue.");
    error.name = "UNAUTHENTICATED";
    throw error;
  }
  const today = todayUtc();
  return state.tools
    .filter((tool) => !tool.removedAt)
    .filter((tool) => (category ? tool.category === category : true))
    .map((tool) => {
      const owner = state.users.find((candidate) => candidate._id === tool.ownerId);
      const availability = toolAvailability(loansForTool(state, tool._id), today);
      return {
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        availability: availability.availability,
        onLoanUntil: availability.onLoanUntil,
        ownerFirstName: owner?.firstName ?? "Neighbor",
        trustedLender: owner?.trustedLender ?? false,
        isOwn: tool.ownerId === user._id,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function listMine(state: DemoState): MyListing[] {
  const user = currentUser(state);
  if (!user) throw Object.assign(new Error("Sign in to continue."), { name: "UNAUTHENTICATED" });
  const today = todayUtc();
  return state.tools
    .filter((tool) => !tool.removedAt && tool.ownerId === user._id)
    .map((tool) => {
      const loans = loansForTool(state, tool._id);
      const availability = toolAvailability(loans, today);
      return {
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        availability: availability.availability,
        onLoanUntil: availability.onLoanUntil,
        pendingCount: loans.filter((loan) => loan.status === "pending").length,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function getTool(state: DemoState, toolId: string): ToolDetail | null {
  const user = currentUser(state);
  if (!user) throw Object.assign(new Error("Sign in to continue."), { name: "UNAUTHENTICATED" });
  const tool = state.tools.find((row) => row._id === toolId && !row.removedAt);
  if (!tool) return null;
  const owner = state.users.find((candidate) => candidate._id === tool.ownerId);
  const loans = loansForTool(state, tool._id);
  const availability = toolAvailability(loans, todayUtc());
  return {
    _id: tool._id,
    name: tool.name,
    category: tool.category,
    condition: tool.condition,
    description: tool.description,
    availability: availability.availability,
    onLoanUntil: availability.onLoanUntil,
    ownerFirstName: owner?.firstName ?? "Neighbor",
    trustedLender: owner?.trustedLender ?? false,
    isOwn: tool.ownerId === user._id,
    booked: loans
      .filter((loan) => loan.status === "approved")
      .map((loan) => ({ startDate: loan.startDate, endDate: loan.endDate })),
  };
}

function toLoanView(state: DemoState, loan: DemoLoan, counterpartName: string): LoanView {
  const tool = state.tools.find((row) => row._id === loan.toolId);
  const today = todayUtc();
  return {
    _id: loan._id,
    toolId: loan.toolId,
    toolName: tool?.name ?? "Removed listing",
    category: tool?.category ?? "other",
    status: loan.status,
    startDate: loan.startDate,
    endDate: loan.endDate,
    overdue: loan.status === "approved" && loan.endDate < today,
    counterpartName,
    activity: latestActivitySummary(eventsForLoan(state, loan._id), Date.now()),
  };
}

export function listMyRequests(state: DemoState): LoanView[] {
  const user = currentUser(state);
  if (!user) throw Object.assign(new Error("Sign in to continue."), { name: "UNAUTHENTICATED" });
  return state.loans
    .filter((loan) => loan.borrowerId === user._id)
    .map((loan) => {
      const tool = state.tools.find((row) => row._id === loan.toolId);
      const owner = tool
        ? state.users.find((candidate) => candidate._id === tool.ownerId)
        : null;
      return toLoanView(state, loan, owner?.firstName ?? "Neighbor");
    })
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
}

export function listIncoming(state: DemoState): LoanView[] {
  const user = currentUser(state);
  if (!user) throw Object.assign(new Error("Sign in to continue."), { name: "UNAUTHENTICATED" });
  const owned = new Set(
    state.tools.filter((tool) => tool.ownerId === user._id && !tool.removedAt).map((tool) => tool._id),
  );
  return state.loans
    .filter((loan) => owned.has(loan.toolId))
    .map((loan) => {
      const borrower = state.users.find((candidate) => candidate._id === loan.borrowerId);
      return toLoanView(state, loan, borrower?.firstName ?? "Neighbor");
    })
    .sort((a, b) => {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (b.status === "pending" && a.status !== "pending") return 1;
      return b.startDate.localeCompare(a.startDate);
    });
}

export function listAllLoans(state: DemoState): LoanView[] {
  assertPolicy(canViewAllLoans(actorFor(state)));
  return state.loans
    .map((loan) => {
      const borrower = state.users.find((candidate) => candidate._id === loan.borrowerId);
      return toLoanView(state, loan, borrower?.firstName ?? "Neighbor");
    })
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
}

export function listAllAdmin(state: DemoState): AdminListing[] {
  assertPolicy(canAdminRemoveTool(actorFor(state)));
  return state.tools
    .filter((tool) => !tool.removedAt)
    .map((tool) => {
      const owner = state.users.find((candidate) => candidate._id === tool.ownerId);
      return {
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        ownerFirstName: owner?.firstName ?? "Unknown",
        ownerId: tool.ownerId,
        trustedLender: owner?.trustedLender ?? false,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function listLenders(state: DemoState): LenderRow[] {
  assertPolicy(canViewAllLoans(actorFor(state)));
  return state.users.map((user) => ({
    _id: user._id,
    firstName: user.firstName,
    role: user.role,
    trustedLender: user.trustedLender,
  }));
}

export function signIn(state: DemoState, userId: string): DemoState {
  return { ...state, currentUserId: userId };
}

export function signOut(state: DemoState): DemoState {
  return { ...state, currentUserId: null };
}

function pushEvent(
  state: DemoState,
  loanId: string,
  summary: string,
): DemoEvent[] {
  return [
    ...state.events,
    {
      _id: nextId("events"),
      loanId,
      kind: "request_notification",
      outcome: "skipped",
      dedupeKey: `request:${loanId}:${Date.now()}`,
      summary,
      createdAt: Date.now(),
    },
  ];
}

export function createTool(state: DemoState, input: ToolInput): DemoState {
  const actor = actorFor(state);
  assertPolicy(canCreateTool(actor));
  const fields = parseToolFields(input);
  const tool: DemoTool = {
    _id: nextId("tools"),
    ownerId: actor.id,
    ...fields,
  };
  return { ...state, tools: [...state.tools, tool] };
}

export function updateTool(
  state: DemoState,
  toolId: string,
  input: ToolInput,
): DemoState {
  const actor = actorFor(state);
  const tool = state.tools.find((row) => row._id === toolId);
  if (!tool) throw Object.assign(new Error("That listing is not on the board."), { name: "NOT_FOUND" });
  assertPolicy(canEditTool(actor, tool));
  const fields = parseToolFields(input);
  return {
    ...state,
    tools: state.tools.map((row) => (row._id === toolId ? { ...row, ...fields } : row)),
  };
}

export function removeTool(state: DemoState, toolId: string): DemoState {
  const actor = actorFor(state);
  const tool = state.tools.find((row) => row._id === toolId);
  if (!tool || tool.removedAt) {
    throw Object.assign(new Error("That listing is not on the board."), { name: "NOT_FOUND" });
  }
  assertPolicy(canDeleteOwnTool(actor, tool));
  return {
    ...state,
    tools: state.tools.map((row) =>
      row._id === toolId ? { ...row, removedAt: Date.now() } : row,
    ),
  };
}

export function adminRemoveTool(state: DemoState, toolId: string): DemoState {
  const actor = actorFor(state);
  assertPolicy(canAdminRemoveTool(actor));
  return {
    ...state,
    tools: state.tools.map((row) =>
      row._id === toolId ? { ...row, removedAt: Date.now() } : row,
    ),
  };
}

export function createLoan(
  state: DemoState,
  toolId: string,
  startDate: string,
  endDate: string,
): DemoState {
  const actor = actorFor(state);
  const tool = state.tools.find((row) => row._id === toolId);
  if (!tool || tool.removedAt) {
    throw Object.assign(new Error("That listing is not on the board."), { name: "NOT_FOUND" });
  }
  assertPolicy(canCreateLoan(actor, tool));
  const dates = parseLoanDates(startDate, endDate, todayUtc());
  const existing = loansForTool(state, toolId);
  if (blockingLoans(existing, dates.startDate, dates.endDate).length > 0) {
    throw Object.assign(new Error("Those dates overlap an approved loan."), { name: "CONFLICT" });
  }
  const loan: DemoLoan = {
    _id: nextId("loans"),
    toolId,
    borrowerId: actor.id,
    startDate: dates.startDate,
    endDate: dates.endDate,
    status: "pending",
    createdAt: Date.now(),
  };
  return {
    ...state,
    loans: [...state.loans, loan],
    events: pushEvent(state, loan._id, "Request notice skipped (local preview)"),
  };
}

export function decideLoan(
  state: DemoState,
  loanId: string,
  status: "approved" | "declined",
): DemoState {
  const actor = actorFor(state);
  const loan = state.loans.find((row) => row._id === loanId);
  if (!loan) throw Object.assign(new Error("That request was not found."), { name: "NOT_FOUND" });
  const tool = state.tools.find((row) => row._id === loan.toolId);
  if (!tool) throw Object.assign(new Error("That listing is not on the board."), { name: "NOT_FOUND" });
  assertPolicy(canDecideLoan(actor, tool));
  if (loan.status !== "pending") {
    throw Object.assign(new Error("This request has already been decided."), { name: "CONFLICT" });
  }
  if (status === "approved") {
    const siblings = loansForTool(state, tool._id);
    if (blockingLoans(siblings, loan.startDate, loan.endDate, loan._id).length > 0) {
      throw Object.assign(new Error("Those dates overlap another approved loan."), {
        name: "CONFLICT",
      });
    }
  }
  return {
    ...state,
    loans: state.loans.map((row) => (row._id === loanId ? { ...row, status } : row)),
    events: pushEvent(state, loanId, "Request notice skipped (local preview)"),
  };
}

export function markReturned(state: DemoState, loanId: string): DemoState {
  const actor = actorFor(state);
  const loan = state.loans.find((row) => row._id === loanId);
  if (!loan) throw Object.assign(new Error("That request was not found."), { name: "NOT_FOUND" });
  const tool = state.tools.find((row) => row._id === loan.toolId);
  if (!tool) throw Object.assign(new Error("That listing is not on the board."), { name: "NOT_FOUND" });
  assertPolicy(canMarkReturned(actor, tool));
  if (loan.status !== "approved") {
    throw Object.assign(new Error("Only an approved loan can be marked returned."), {
      name: "CONFLICT",
    });
  }
  return {
    ...state,
    loans: state.loans.map((row) =>
      row._id === loanId ? { ...row, status: "returned" } : row,
    ),
    events: pushEvent(state, loanId, "Request notice skipped (local preview)"),
  };
}

export function cancelLoan(state: DemoState, loanId: string): DemoState {
  const actor = actorFor(state);
  const loan = state.loans.find((row) => row._id === loanId);
  if (!loan) throw Object.assign(new Error("That request was not found."), { name: "NOT_FOUND" });
  assertPolicy(canCancelLoan(actor, loan));
  return {
    ...state,
    loans: state.loans.map((row) =>
      row._id === loanId ? { ...row, status: "cancelled" } : row,
    ),
    events: pushEvent(state, loanId, "Request notice skipped (local preview)"),
  };
}

export function setTrustedLender(
  state: DemoState,
  userId: string,
  trusted: boolean,
): DemoState {
  assertPolicy(canSetTrustedLender(actorFor(state)));
  return {
    ...state,
    users: state.users.map((user) =>
      user._id === userId ? { ...user, trustedLender: trusted } : user,
    ),
  };
}
