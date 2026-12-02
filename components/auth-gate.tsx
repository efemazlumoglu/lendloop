"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingBlock } from "@/components/empty-state";
import { useAppApi } from "@/lib/app-api";

export function AuthGate({
  children,
  admin,
}: {
  children: ReactNode;
  admin?: boolean;
}) {
  const app = useAppApi();

  if (!app.ready) return <LoadingBlock />;
  if (!app.signedIn) {
    return (
      <EmptyState
        title="Sign in to continue"
        body="Listings, requests and incoming loans are only available after you sign in."
        action={
          <Button asChild>
            <Link href="/sign-in">Sign in to lend or borrow</Link>
          </Button>
        }
      />
    );
  }
  if (admin && app.me?.role !== "admin") {
    return (
      <EmptyState
        title="Admins only"
        body="This page is limited to neighbors with the admin role."
        action={
          <Button asChild variant="outline">
            <Link href="/browse">Back to the board</Link>
          </Button>
        }
      />
    );
  }
  return <>{children}</>;
}
