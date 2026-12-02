"use client";

import { DEMO_MODE } from "@/lib/config";

export function DemoBanner() {
  if (!DEMO_MODE) return null;
  return (
    <div className="bg-primary text-primary-foreground">
      <p className="mx-auto max-w-6xl px-4 py-2 text-center text-xs sm:px-6">
        Local preview with seed data. Clerk and Convex are not configured on this
        machine — sign in as Maya, Jordan, Priya or Sam from the sign-in page.
      </p>
    </div>
  );
}
