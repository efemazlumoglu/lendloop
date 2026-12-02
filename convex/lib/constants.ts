export const CATEGORIES = [
  "power",
  "garden",
  "kitchen",
  "camping",
  "other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CONDITIONS = ["excellent", "good", "fair", "worn"] as const;

export type Condition = (typeof CONDITIONS)[number];

export const LOAN_STATUSES = [
  "pending",
  "approved",
  "declined",
  "returned",
  "cancelled",
] as const;

export type LoanStatus = (typeof LOAN_STATUSES)[number];

export const ROLES = ["member", "admin"] as const;

export type Role = (typeof ROLES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  power: "Power tools",
  garden: "Garden",
  kitchen: "Kitchen",
  camping: "Camping",
  other: "Other",
};

export const CONDITION_LABELS: Record<Condition, string> = {
  excellent: "Excellent",
  good: "Good",
  fair: "Fair",
  worn: "Worn but usable",
};

export const NAME_MAX = 80;
export const DESCRIPTION_MAX = 400;
export const HMAC_MAX_SKEW_MS = 5 * 60 * 1000;
