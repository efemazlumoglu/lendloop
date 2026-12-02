import { describe, expect, it } from "vitest";
import {
  datesOverlap,
  isCurrentLoan,
  isIsoDate,
  isOverdue,
} from "../convex/lib/dates";

describe("date helpers", () => {
  it("validates calendar dates rather than zero-padded numbers", () => {
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-13-01")).toBe(false);
  });

  it("treats inclusive ranges as overlapping", () => {
    expect(datesOverlap("2026-01-01", "2026-01-05", "2026-01-05", "2026-01-08")).toBe(
      true,
    );
    expect(datesOverlap("2026-01-01", "2026-01-04", "2026-01-05", "2026-01-08")).toBe(
      false,
    );
  });

  it("marks an approved loan current or overdue against today", () => {
    expect(isCurrentLoan("approved", "2026-01-01", "2026-01-10", "2026-01-05")).toBe(
      true,
    );
    expect(isCurrentLoan("approved", "2026-01-01", "2026-01-02", "2026-01-05")).toBe(
      true,
    );
    expect(isOverdue("approved", "2026-01-01", "2026-01-05")).toBe(true);
    expect(isOverdue("pending", "2026-01-01", "2026-01-05")).toBe(false);
  });
});
