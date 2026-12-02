export const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
export const clerkPublishableKey =
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

export const hasLiveBackend = Boolean(convexUrl && clerkPublishableKey);

export const DEMO_MODE =
  process.env.NEXT_PUBLIC_DEMO_MODE === "true" || !hasLiveBackend;
