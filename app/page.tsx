"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingBlock } from "@/components/empty-state";
import { useAppApi } from "@/lib/app-api";
import { categoryLabel } from "@/lib/format";

export default function HomePage() {
  const app = useAppApi();
  const tools = app.publicTools;

  return (
    <div className="grid gap-10">
      <section className="max-w-2xl">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          LendLoop
        </p>
        <h1 className="font-heading mt-2 text-4xl leading-tight sm:text-5xl">
          Borrow what you need. Lend what you don&apos;t.
        </h1>
        <p className="mt-4 max-w-xl text-muted-foreground">
          A neighborhood board for drills, tents, mixers and the rest of the
          garage. List a tool, ask for a date range, and let the owner decide.
          Reminders for overdue loans run in the background.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {app.signedIn ? (
            <Button asChild>
              <Link href="/browse">Open the board</Link>
            </Button>
          ) : (
            <Button asChild>
              <Link href="/sign-in">Sign in to lend or borrow</Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link href="/browse">Browse available tools</Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-4">
        <div>
          <h2 className="font-heading text-2xl">On the board today</h2>
          <p className="text-sm text-muted-foreground">
            Names and categories only. Owner details stay off the public list.
          </p>
        </div>
        {tools === undefined ? (
          <LoadingBlock />
        ) : tools.length === 0 ? (
          <EmptyState
            title="Nothing is listed yet"
            body="When neighbors add tools, the ones that are free today will show up here."
          />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {tools.map((tool) => (
              <li
                key={`${tool.category}-${tool.name}`}
                className="flex items-center justify-between gap-4 px-4 py-3"
              >
                <span className="font-medium">{tool.name}</span>
                <span className="text-sm text-muted-foreground">
                  {categoryLabel(tool.category)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
