"use client";

import { toast } from "sonner";
import { AuthGate } from "@/components/auth-gate";
import { EmptyState, LoadingBlock } from "@/components/empty-state";
import { LoanCard } from "@/components/loan-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAppApi } from "@/lib/app-api";
import { categoryLabel, errorMessage } from "@/lib/format";

export default function AdminPage() {
  const app = useAppApi();

  return (
    <AuthGate admin>
      <div className="grid gap-10">
        <div>
          <h1 className="font-heading text-3xl">Admin</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Remove any listing, review every loan, and mark a neighbor as a Trusted
            Lender. These actions are enforced in Convex, not only in this page.
          </p>
        </div>

        <section className="grid gap-4">
          <h2 className="font-heading text-xl">Listings</h2>
          {app.adminListings === undefined ? (
            <LoadingBlock />
          ) : app.adminListings.length === 0 ? (
            <EmptyState title="No listings" body="The board is empty." />
          ) : (
            <div className="grid gap-3">
              {app.adminListings.map((tool) => (
                <Card key={tool._id}>
                  <CardHeader>
                    <CardTitle>{tool.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
                    <p className="text-muted-foreground">
                      {categoryLabel(tool.category)} · {tool.ownerFirstName}
                      {tool.trustedLender ? " · Trusted Lender" : ""}
                    </p>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={async () => {
                        try {
                          await app.adminRemoveTool(tool._id);
                          toast.success("Listing removed.");
                        } catch (error) {
                          toast.error(errorMessage(error));
                        }
                      }}
                    >
                      Remove listing
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section className="grid gap-4">
          <h2 className="font-heading text-xl">Trusted lenders</h2>
          {app.lenders === undefined ? (
            <LoadingBlock />
          ) : (
            <div className="grid gap-3">
              {app.lenders.map((lender) => (
                <Card key={lender._id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5 text-sm">
                    <p>
                      {lender.firstName}
                      <span className="text-muted-foreground">
                        {" "}
                        · {lender.role}
                        {lender.trustedLender ? " · Trusted" : ""}
                      </span>
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        try {
                          await app.setTrustedLender(lender._id, !lender.trustedLender);
                          toast.success("Updated.");
                        } catch (error) {
                          toast.error(errorMessage(error));
                        }
                      }}
                    >
                      {lender.trustedLender ? "Remove trust mark" : "Mark trusted"}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section className="grid gap-4">
          <h2 className="font-heading text-xl">All loans</h2>
          {app.allLoans === undefined ? (
            <LoadingBlock />
          ) : app.allLoans.length === 0 ? (
            <EmptyState title="No loans yet" body="Requests will appear here." />
          ) : (
            <div className="grid gap-4">
              {app.allLoans.map((loan) => (
                <LoanCard key={loan._id} loan={loan} perspective="admin" />
              ))}
            </div>
          )}
        </section>
      </div>
    </AuthGate>
  );
}
