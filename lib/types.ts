import type { Category, Condition, LoanStatus, Role } from "@/convex/lib/constants";

export type { Category, Condition, LoanStatus, Role };

export type PublicTool = {
  name: string;
  category: Category;
};

export type Me = {
  _id: string;
  firstName: string;
  role: Role;
  trustedLender: boolean;
};

export type BrowseTool = {
  _id: string;
  name: string;
  category: Category;
  condition: Condition;
  description: string;
  availability: "available" | "on_loan";
  onLoanUntil?: string;
  ownerFirstName: string;
  trustedLender: boolean;
  isOwn: boolean;
};

export type MyListing = {
  _id: string;
  name: string;
  category: Category;
  condition: Condition;
  description: string;
  availability: "available" | "on_loan";
  onLoanUntil?: string;
  pendingCount: number;
};

export type ToolDetail = BrowseTool & {
  booked: { startDate: string; endDate: string }[];
};

export type LoanView = {
  _id: string;
  toolId: string;
  toolName: string;
  category: Category;
  status: LoanStatus;
  startDate: string;
  endDate: string;
  overdue: boolean;
  counterpartName: string;
  activity: { summary: string; at: number } | null;
};

export type AdminListing = {
  _id: string;
  name: string;
  category: Category;
  ownerFirstName: string;
  ownerId: string;
  trustedLender: boolean;
};

export type LenderRow = {
  _id: string;
  firstName: string;
  role: Role;
  trustedLender: boolean;
};

export type ToolInput = {
  name: string;
  category: Category;
  condition: Condition;
  description: string;
};
