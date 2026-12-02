const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const utc = Date.UTC(year, month - 1, day);
  const asString = new Date(utc).toISOString().slice(0, 10);
  return asString === value;
}

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addUtcDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const utc = Date.UTC(year, month - 1, day + days);
  return new Date(utc).toISOString().slice(0, 10);
}

export function datesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function isCurrentLoan(
  status: string,
  startDate: string,
  endDate: string,
  today: string,
): boolean {
  if (status !== "approved") return false;
  const effectiveEnd = endDate < today ? today : endDate;
  return datesOverlap(startDate, effectiveEnd, today, today);
}

export function isOverdue(
  status: string,
  endDate: string,
  today: string,
): boolean {
  return status === "approved" && endDate < today;
}

export function daysBetween(start: string, end: string): number {
  const a = Date.parse(`${start}T00:00:00.000Z`);
  const b = Date.parse(`${end}T00:00:00.000Z`);
  return Math.round((b - a) / 86_400_000);
}

export function relativeDay(offset: number, from = todayUtc()): string {
  return addUtcDays(from, offset);
}
