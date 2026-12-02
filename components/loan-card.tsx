"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { AvailabilityBadge, StatusBadge } from "@/components/status-badge";
import { useAppApi } from "@/lib/app-api";
import { categoryLabel, errorMessage, formatRange } from "@/lib/format";
import type { LoanView } from "@/lib/types";

export function LoanCard({
  loan,
  perspective,
}: {
  loan: LoanView;
  perspective: "borrower" | "owner" | "admin";
}) {
  const app = useAppApi();
  const [pending, setPending] = useState<string | null>(null);

  async function run(label: string, action: () => Promise<void>) {
    setPending(label);
    try {
      await action();
      toast.success("Updated.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPending(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>{loan.toolName}</CardTitle>
            <p className="text-muted-foreground">
              {categoryLabel(loan.category)} · {formatRange(loan.startDate, loan.endDate)}
            </p>
          </div>
          <StatusBadge status={loan.status} overdue={loan.overdue} />
        </div>
      </CardHeader>
      <CardContent className="grid gap-1 text-sm">
        <p>
          {perspective === "borrower" ? "Lender" : "Borrower"}: {loan.counterpartName}
        </p>
        {loan.activity ? (
          <p className="text-muted-foreground">{loan.activity.summary}</p>
        ) : (
          <p className="text-muted-foreground">No automation activity yet.</p>
        )}
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2">
        {perspective === "owner" && loan.status === "pending" ? (
          <>
            <Button
              size="sm"
              disabled={pending !== null}
              onClick={() => run("approve", () => app.decideLoan(loan._id, "approved"))}
            >
              {pending === "approve" ? "Approving…" : "Approve"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={pending !== null}
              onClick={() => run("decline", () => app.decideLoan(loan._id, "declined"))}
            >
              Decline
            </Button>
          </>
        ) : null}
        {perspective === "owner" && loan.status === "approved" ? (
          <Button
            size="sm"
            disabled={pending !== null}
            onClick={() => run("return", () => app.markReturned(loan._id))}
          >
            {pending === "return" ? "Saving…" : "Mark returned"}
          </Button>
        ) : null}
        {perspective === "borrower" &&
        (loan.status === "pending" || loan.status === "approved") ? (
          <Button
            size="sm"
            variant="outline"
            disabled={pending !== null}
            onClick={() => run("cancel", () => app.cancelLoan(loan._id))}
          >
            {loan.status === "pending" ? "Withdraw request" : "Cancel loan"}
          </Button>
        ) : null}
      </CardFooter>
    </Card>
  );
}

export function ToolBrowseCard({
  name,
  category,
  description,
  availability,
  onLoanUntil,
  ownerFirstName,
  trustedLender,
  isOwn,
  href,
}: {
  name: string;
  category: LoanView["category"];
  description: string;
  availability: "available" | "on_loan";
  onLoanUntil?: string;
  ownerFirstName: string;
  trustedLender: boolean;
  isOwn: boolean;
  href: string;
}) {
  return (
    <a href={href} className="block">
      <Card className="h-full transition-colors hover:bg-muted/40">
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>{name}</CardTitle>
              <p className="text-muted-foreground">{categoryLabel(category)}</p>
            </div>
            <AvailabilityBadge availability={availability} onLoanUntil={onLoanUntil} />
          </div>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm">
          <p>{description}</p>
          <p className="text-muted-foreground">
            {isOwn ? "Your listing" : `Listed by ${ownerFirstName}`}
            {trustedLender ? " · Trusted Lender" : ""}
          </p>
        </CardContent>
      </Card>
    </a>
  );
}
