import { CATEGORY_LABELS, CONDITION_LABELS, type Category, type Condition, type LoanStatus } from "@/convex/lib/constants";

export function categoryLabel(category: Category) {
  return CATEGORY_LABELS[category];
}

export function conditionLabel(condition: Condition) {
  return CONDITION_LABELS[condition];
}

export function formatDay(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatRange(start: string, end: string) {
  return `${formatDay(start)} – ${formatDay(end)}`;
}

export function statusLabel(status: LoanStatus) {
  switch (status) {
    case "pending":
      return "Pending";
    case "approved":
      return "Approved";
    case "declined":
      return "Declined";
    case "returned":
      return "Returned";
    case "cancelled":
      return "Withdrawn";
  }
}

export function errorMessage(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Try again.";
}
