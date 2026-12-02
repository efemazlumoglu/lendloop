"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, CONDITIONS } from "@/convex/lib/constants";
import { CATEGORY_LABELS, CONDITION_LABELS } from "@/convex/lib/constants";
import type { ToolInput } from "@/lib/types";

export function ToolForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Partial<ToolInput>;
  submitLabel: string;
  onSubmit: (input: ToolInput) => Promise<void>;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="grid gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setPending(true);
        setError(null);
        try {
          await onSubmit({
            name: String(form.get("name") ?? ""),
            category: String(form.get("category") ?? "other") as ToolInput["category"],
            condition: String(form.get("condition") ?? "good") as ToolInput["condition"],
            description: String(form.get("description") ?? ""),
          });
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Could not save that listing.");
          setPending(false);
        }
      }}
    >
      <div className="grid gap-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          name="name"
          required
          maxLength={80}
          defaultValue={initial?.name}
          placeholder="Bosch hammer drill"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="category">Category</Label>
          <select
            id="category"
            name="category"
            defaultValue={initial?.category ?? "power"}
            className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm"
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="condition">Condition</Label>
          <select
            id="condition"
            name="condition"
            defaultValue={initial?.condition ?? "good"}
            className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm"
          >
            {CONDITIONS.map((condition) => (
              <option key={condition} value={condition}>
                {CONDITION_LABELS[condition]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="description">Short description</Label>
        <Textarea
          id="description"
          name="description"
          required
          maxLength={400}
          defaultValue={initial?.description}
          placeholder="What it is, what comes with it, and any quirks a neighbor should know."
        />
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
