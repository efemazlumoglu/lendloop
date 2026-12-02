import type { Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { datesOverlap, isCurrentLoan, todayUtc } from "./dates";

export type LoanWindow = {
  _id: string;
  status: string;
  startDate: string;
  endDate: string;
};

export type ActivityEvent = {
  summary: string;
  createdAt: number;
};

export async function loansForTool(ctx: QueryCtx, toolId: Id<"tools">) {
  return await ctx.db
    .query("loans")
    .withIndex("by_tool", (q) => q.eq("toolId", toolId))
    .collect();
}

export function blockingLoans(
  loans: LoanWindow[],
  startDate: string,
  endDate: string,
  ignoreLoanId?: string,
  today = todayUtc(),
) {
  return loans.filter((loan) => {
    if (ignoreLoanId && loan._id === ignoreLoanId) return false;
    if (loan.status !== "approved") return false;
    const effectiveEnd = loan.endDate < today ? today : loan.endDate;
    return datesOverlap(loan.startDate, effectiveEnd, startDate, endDate);
  });
}

export function currentLoan(loans: LoanWindow[], today = todayUtc()) {
  return (
    loans.find((loan) =>
      isCurrentLoan(loan.status, loan.startDate, loan.endDate, today),
    ) ?? null
  );
}

export function toolAvailability(
  loans: LoanWindow[],
  today = todayUtc(),
): { availability: "available" | "on_loan"; onLoanUntil?: string } {
  const current = currentLoan(loans, today);
  if (!current) return { availability: "available" };
  return { availability: "on_loan", onLoanUntil: current.endDate };
}

export function latestActivitySummary(
  events: ActivityEvent[],
  now = Date.now(),
): { summary: string; at: number } | null {
  if (events.length === 0) return null;
  const latest = [...events].sort((a, b) => b.createdAt - a.createdAt)[0];
  const days = Math.max(0, Math.floor((now - latest.createdAt) / 86_400_000));
  const when =
    days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
  return { summary: `${latest.summary} ${when}`, at: latest.createdAt };
}
