"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { AuthGate } from "@/components/auth-gate";
import { EmptyState, LoadingBlock } from "@/components/empty-state";
import { AvailabilityBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppApi, useToolDetail } from "@/lib/app-api";
import { categoryLabel, conditionLabel, errorMessage, formatRange } from "@/lib/format";
import { todayUtc } from "@/convex/lib/dates";

export default function ToolDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const app = useAppApi();
  const tool = useToolDetail(params.id);
  const [pending, setPending] = useState(false);

  return (
    <AuthGate>
      {tool === undefined ? (
        <LoadingBlock />
      ) : tool === null ? (
        <EmptyState
          title="That tool is not on the board"
          body="It may have been removed by the owner or an admin."
        />
      ) : (
        <div className="mx-auto grid max-w-xl gap-8">
          <div className="grid gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h1 className="font-heading text-3xl">{tool.name}</h1>
              <AvailabilityBadge
                availability={tool.availability}
                onLoanUntil={tool.onLoanUntil}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {categoryLabel(tool.category)} · {conditionLabel(tool.condition)}
            </p>
            <p>{tool.description}</p>
            <p className="text-sm text-muted-foreground">
              {tool.isOwn
                ? "This is your listing."
                : `Listed by ${tool.ownerFirstName}${tool.trustedLender ? " · Trusted Lender" : ""}`}
            </p>
          </div>

          {tool.booked.length > 0 ? (
            <div>
              <h2 className="font-heading text-lg">Already booked</h2>
              <ul className="mt-2 list-disc pl-5 text-sm text-muted-foreground">
                {tool.booked.map((range) => (
                  <li key={`${range.startDate}-${range.endDate}`}>
                    {formatRange(range.startDate, range.endDate)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {tool.isOwn ? (
            <Button asChild variant="outline">
              <a href={`/listings/${tool._id}/edit`}>Edit listing</a>
            </Button>
          ) : (
            <form
              className="grid gap-4 rounded-2xl border border-border bg-card p-5"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                setPending(true);
                try {
                  await app.createLoan(
                    params.id,
                    String(form.get("startDate") ?? ""),
                    String(form.get("endDate") ?? ""),
                  );
                  toast.success("Request sent.");
                  router.push("/requests");
                } catch (error) {
                  toast.error(errorMessage(error));
                } finally {
                  setPending(false);
                }
              }}
            >
              <h2 className="font-heading text-lg">Request a date range</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="startDate">Start</Label>
                  <Input
                    id="startDate"
                    name="startDate"
                    type="date"
                    required
                    min={todayUtc()}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="endDate">End</Label>
                  <Input
                    id="endDate"
                    name="endDate"
                    type="date"
                    required
                    min={todayUtc()}
                  />
                </div>
              </div>
              <Button type="submit" disabled={pending}>
                {pending ? "Sending…" : "Send request"}
              </Button>
            </form>
          )}
        </div>
      )}
    </AuthGate>
  );
}
