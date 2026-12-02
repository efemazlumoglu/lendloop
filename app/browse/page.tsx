"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AuthGate } from "@/components/auth-gate";
import { EmptyState, LoadingBlock } from "@/components/empty-state";
import { ToolBrowseCard } from "@/components/loan-card";
import { Button } from "@/components/ui/button";
import { CATEGORIES, CATEGORY_LABELS } from "@/convex/lib/constants";
import { useAppApi } from "@/lib/app-api";
import type { Category } from "@/lib/types";

export default function BrowsePage() {
  const app = useAppApi();
  const [category, setCategory] = useState<Category | "all">("all");
  const tools = useMemo(() => {
    const rows = app.browse ?? [];
    if (category === "all") return rows;
    return rows.filter((tool) => tool.category === category);
  }, [app.browse, category]);

  return (
    <AuthGate>
      <div className="grid gap-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-heading text-3xl">All tools</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Availability is based on approved loans covering today.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/listings/new">List a tool</Link>
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <FilterChip
            active={category === "all"}
            onClick={() => setCategory("all")}
          >
            All
          </FilterChip>
          {CATEGORIES.map((item) => (
            <FilterChip
              key={item}
              active={category === item}
              onClick={() => setCategory(item)}
            >
              {CATEGORY_LABELS[item]}
            </FilterChip>
          ))}
        </div>
        {app.browse === undefined ? (
          <LoadingBlock />
        ) : tools.length === 0 ? (
          <EmptyState
            title="No tools in this category"
            body="Try another filter, or list something from your own shed."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {tools.map((tool) => (
              <ToolBrowseCard
                key={tool._id}
                {...tool}
                href={tool.isOwn ? `/listings/${tool._id}/edit` : `/tools/${tool._id}`}
              />
            ))}
          </div>
        )}
      </div>
    </AuthGate>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? "rounded-full bg-primary px-3 py-1 text-sm text-primary-foreground"
          : "rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground hover:text-foreground"
      }
    >
      {children}
    </button>
  );
}
