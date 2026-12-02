import { Badge } from "@/components/ui/badge";
import type { LoanStatus } from "@/convex/lib/constants";
import { statusLabel } from "@/lib/format";

export function StatusBadge({
  status,
  overdue,
}: {
  status: LoanStatus;
  overdue?: boolean;
}) {
  if (overdue) {
    return <Badge variant="destructive">Overdue</Badge>;
  }
  const variant =
    status === "approved"
      ? "default"
      : status === "pending"
        ? "secondary"
        : "outline";
  return <Badge variant={variant}>{statusLabel(status)}</Badge>;
}

export function AvailabilityBadge({
  availability,
  onLoanUntil,
}: {
  availability: "available" | "on_loan";
  onLoanUntil?: string;
}) {
  if (availability === "available") {
    return <Badge>Available</Badge>;
  }
  return (
    <Badge variant="secondary">
      On loan{onLoanUntil ? ` until ${onLoanUntil}` : ""}
    </Badge>
  );
}
