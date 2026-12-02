"use client";

import { AuthGate } from "@/components/auth-gate";
import { EmptyState, LoadingBlock } from "@/components/empty-state";
import { LoanCard } from "@/components/loan-card";
import { useAppApi } from "@/lib/app-api";

export default function RequestsPage() {
  const app = useAppApi();

  return (
    <AuthGate>
      <div className="grid gap-6">
        <div>
          <h1 className="font-heading text-3xl">My requests</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tools you have asked to borrow, including overdue flags and the latest
            automation note on each loan.
          </p>
        </div>
        {app.requests === undefined ? (
          <LoadingBlock />
        ) : app.requests.length === 0 ? (
          <EmptyState
            title="No requests yet"
            body="Browse the board and pick a date range on anything you need."
          />
        ) : (
          <div className="grid gap-4">
            {app.requests.map((loan) => (
              <LoanCard key={loan._id} loan={loan} perspective="borrower" />
            ))}
          </div>
        )}
      </div>
    </AuthGate>
  );
}
