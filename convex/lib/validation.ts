import {
  CATEGORIES,
  CONDITIONS,
  DESCRIPTION_MAX,
  NAME_MAX,
  type Category,
  type Condition,
} from "./constants";
import { isIsoDate } from "./dates";

export function requireText(
  value: string,
  field: string,
  max: number,
): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw Object.assign(new Error(`${field} is required.`), { name: "INVALID" });
  }
  if (trimmed.length > max) {
    throw Object.assign(
      new Error(`${field} must be at most ${max} characters.`),
      { name: "INVALID" },
    );
  }
  return trimmed;
}

export function parseCategory(value: string): Category {
  if ((CATEGORIES as readonly string[]).includes(value)) {
    return value as Category;
  }
  throw Object.assign(new Error("Unknown category."), { name: "INVALID" });
}

export function parseCondition(value: string): Condition {
  if ((CONDITIONS as readonly string[]).includes(value)) {
    return value as Condition;
  }
  throw Object.assign(new Error("Unknown condition."), { name: "INVALID" });
}

export function parseToolFields(args: {
  name: string;
  category: string;
  condition: string;
  description: string;
}) {
  return {
    name: requireText(args.name, "Name", NAME_MAX),
    category: parseCategory(args.category),
    condition: parseCondition(args.condition),
    description: requireText(args.description, "Description", DESCRIPTION_MAX),
  };
}

export function parseLoanDates(startDate: string, endDate: string, today: string) {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) {
    throw Object.assign(new Error("Dates must use YYYY-MM-DD."), {
      name: "INVALID",
    });
  }
  if (startDate > endDate) {
    throw Object.assign(new Error("The end date must be on or after the start."), {
      name: "INVALID",
    });
  }
  if (endDate < today) {
    throw Object.assign(new Error("That date range is already in the past."), {
      name: "INVALID",
    });
  }
  return { startDate, endDate };
}
