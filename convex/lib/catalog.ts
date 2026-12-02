import type { Category, Condition, LoanStatus, Role } from "./constants";
import { relativeDay } from "./dates";

export type SeedNeighbor = {
  key: string;
  clerkUserId: string;
  firstName: string;
  role: Role;
  trustedLender: boolean;
};

export type SeedTool = {
  key: string;
  ownerKey: string;
  name: string;
  category: Category;
  condition: Condition;
  description: string;
};

export type SeedLoan = {
  key: string;
  toolKey: string;
  borrowerKey: string;
  startOffset: number;
  endOffset: number;
  status: LoanStatus;
};

export const SEED_NEIGHBORS: SeedNeighbor[] = [
  {
    key: "maya",
    clerkUserId: "seed|maya",
    firstName: "Maya",
    role: "member",
    trustedLender: true,
  },
  {
    key: "jordan",
    clerkUserId: "seed|jordan",
    firstName: "Jordan",
    role: "member",
    trustedLender: false,
  },
  {
    key: "sam",
    clerkUserId: "seed|sam",
    firstName: "Sam",
    role: "admin",
    trustedLender: false,
  },
  {
    key: "priya",
    clerkUserId: "seed|priya",
    firstName: "Priya",
    role: "member",
    trustedLender: true,
  },
];

export const SEED_TOOLS: SeedTool[] = [
  {
    key: "circular-saw",
    ownerKey: "maya",
    name: "DeWalt circular saw",
    category: "power",
    condition: "good",
    description: "7-1/4 inch blade, stays in the basement workshop. Blade is sharp.",
  },
  {
    key: "hammer-drill",
    ownerKey: "maya",
    name: "Bosch hammer drill",
    category: "power",
    condition: "excellent",
    description: "SDS-plus, comes with a short masonry bit set.",
  },
  {
    key: "pruners",
    ownerKey: "priya",
    name: "Fiskars pruning shears",
    category: "garden",
    condition: "good",
    description: "Bypass shears, wiped down after every use.",
  },
  {
    key: "hedge-trimmer",
    ownerKey: "priya",
    name: "Electric hedge trimmer",
    category: "garden",
    condition: "fair",
    description: "Corded, 20-inch blade. Fine for the front hedge, a bit loud.",
  },
  {
    key: "stand-mixer",
    ownerKey: "jordan",
    name: "KitchenAid stand mixer",
    category: "kitchen",
    condition: "excellent",
    description: "Artisan 5-quart with the paddle and dough hook.",
  },
  {
    key: "griddle",
    ownerKey: "jordan",
    name: "Cast-iron griddle",
    category: "kitchen",
    condition: "good",
    description: "Seasoned, two-burner. Pick up with a towel — it is heavy.",
  },
  {
    key: "tent",
    ownerKey: "maya",
    name: "MSR Hubba Hubba tent",
    category: "camping",
    condition: "good",
    description: "Two-person, footprint included. Last seam-sealed in spring.",
  },
  {
    key: "pull-saw",
    ownerKey: "priya",
    name: "Japanese pull saw",
    category: "other",
    condition: "excellent",
    description: "Ryoba, 240mm. Keep the teeth in the plastic guard.",
  },
];

export const SEED_LOANS: SeedLoan[] = [
  {
    key: "overdue-saw",
    toolKey: "circular-saw",
    borrowerKey: "jordan",
    startOffset: -10,
    endOffset: -2,
    status: "approved",
  },
  {
    key: "active-mixer",
    toolKey: "stand-mixer",
    borrowerKey: "maya",
    startOffset: -1,
    endOffset: 4,
    status: "approved",
  },
  {
    key: "pending-tent",
    toolKey: "tent",
    borrowerKey: "priya",
    startOffset: 3,
    endOffset: 10,
    status: "pending",
  },
  {
    key: "returned-pruners",
    toolKey: "pruners",
    borrowerKey: "jordan",
    startOffset: -20,
    endOffset: -14,
    status: "returned",
  },
];

export function materializeSeedDates(now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  return SEED_LOANS.map((loan) => ({
    ...loan,
    startDate: relativeDay(loan.startOffset, today),
    endDate: relativeDay(loan.endOffset, today),
  }));
}
