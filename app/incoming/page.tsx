"use client";

import { AuthGate } from "@/components/auth-gate";
import { EmptyState, LoadingBlock } from "@/components/empty-state";
import { LoanCard } from "@/components/loan-card";
import { useAppApi } from "@/lib/app-api";

export default function IncomingPage() {
  const app = useAppApi();

  return (
    <AuthGate>
      <div className="grid gap-6">
        <div>
          <h1 className="font-heading text-3xl">Incoming requests</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Approve, decline, or mark a loan returned on tools you listed.
          </p>
        </div>
        {app.incoming === undefined ? (
          <LoadingBlock />
        ) : app.incoming.length === 0 ? (
          <EmptyState
            title="No incoming requests"
            body="When a neighbor asks for one of your tools, it will land here."
          />
        ) : (
          <div className="grid gap-4">
            {app.incoming.map((loan) => (
              <LoanCard key={loan._id} loan={loan} perspective="owner" />
            ))}
          </div>
        )}
      </div>
    </AuthGate>
  );
}
