"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { useEffect, type ReactNode } from "react";
import { useMutation } from "convex/react";
import { Toaster } from "@/components/ui/sonner";
import { api } from "@/convex/_generated/api";
import { clerkPublishableKey, convexUrl, DEMO_MODE } from "@/lib/config";
import { AppApiProvider } from "@/lib/app-api";
import { DemoStoreProvider } from "@/lib/demo/store";

const convex = new ConvexReactClient(
  convexUrl ?? "https://placeholder.convex.cloud",
  { logger: false },
);

function EnsureProfile() {
  const { isSignedIn } = useAuth();
  const ensure = useMutation(api.users.ensure);

  useEffect(() => {
    if (!isSignedIn) return;
    void ensure();
  }, [ensure, isSignedIn]);

  return null;
}

function LiveTree({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider publishableKey={clerkPublishableKey ?? ""}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <EnsureProfile />
        <AppApiProvider>{children}</AppApiProvider>
        <Toaster />
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}

function DemoTree({ children }: { children: ReactNode }) {
  return (
    <ConvexProvider client={convex}>
      <DemoStoreProvider>
        <AppApiProvider>
          {children}
          <Toaster />
        </AppApiProvider>
      </DemoStoreProvider>
    </ConvexProvider>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  if (DEMO_MODE) return <DemoTree>{children}</DemoTree>;
  return <LiveTree>{children}</LiveTree>;
}

