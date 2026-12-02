"use client";

import Link from "next/link";
import { toast } from "sonner";
import { AuthGate } from "@/components/auth-gate";
import { EmptyState, LoadingBlock } from "@/components/empty-state";
import { AvailabilityBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppApi } from "@/lib/app-api";
import { categoryLabel, conditionLabel, errorMessage } from "@/lib/format";

export default function ListingsPage() {
  const app = useAppApi();

  return (
    <AuthGate>
      <div className="grid gap-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-heading text-3xl">My listings</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Create, edit and take down tools you are willing to lend.
            </p>
          </div>
          <Button asChild>
            <Link href="/listings/new">List a tool</Link>
          </Button>
        </div>
        {app.listings === undefined ? (
          <LoadingBlock />
        ) : app.listings.length === 0 ? (
          <EmptyState
            title="You have not listed anything yet"
            body="A short description and an honest condition note is enough."
            action={
              <Button asChild>
                <Link href="/listings/new">List a tool</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4">
            {app.listings.map((tool) => (
              <Card key={tool._id}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle>{tool.name}</CardTitle>
                      <p className="text-muted-foreground">
                        {categoryLabel(tool.category)} · {conditionLabel(tool.condition)}
                      </p>
                    </div>
                    <AvailabilityBadge
                      availability={tool.availability}
                      onLoanUntil={tool.onLoanUntil}
                    />
                  </div>
                </CardHeader>
                <CardContent className="text-sm">
                  <p>{tool.description}</p>
                  {tool.pendingCount > 0 ? (
                    <p className="mt-2 text-muted-foreground">
                      {tool.pendingCount} pending request
                      {tool.pendingCount === 1 ? "" : "s"}
                    </p>
                  ) : null}
                </CardContent>
                <CardFooter className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/listings/${tool._id}/edit`}>Edit</Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={async () => {
                      try {
                        await app.removeTool(tool._id);
                        toast.success("Listing removed.");
                      } catch (error) {
                        toast.error(errorMessage(error));
                      }
                    }}
                  >
                    Delete
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AuthGate>
  );
}
