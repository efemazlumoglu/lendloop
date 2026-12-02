"use client";

import { UserButton } from "@clerk/nextjs";
import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { DEMO_MODE } from "@/lib/config";
import { useAppApi } from "@/lib/app-api";
import { cn } from "@/lib/utils";

const links = [
  { href: "/browse", label: "Browse" },
  { href: "/listings", label: "My listings" },
  { href: "/requests", label: "My requests" },
  { href: "/incoming", label: "Incoming" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const app = useAppApi();
  const nav = app.signedIn
    ? [
        ...links,
        ...(app.me?.role === "admin" ? [{ href: "/admin", label: "Admin" }] : []),
      ]
    : [];

  return (
    <header className="border-b border-border/80 bg-[color-mix(in_oklch,var(--background),var(--card)_40%)]/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-heading text-2xl tracking-tight">LendLoop</span>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            neighborhood tools
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm transition-colors",
                pathname === item.href
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {app.signedIn ? (
            <>
              {DEMO_MODE ? (
                <select
                  aria-label="Switch preview neighbor"
                  className="hidden h-8 rounded-lg border border-border bg-background px-2 text-xs sm:block"
                  value={app.me?._id}
                  onChange={(event) => app.signIn(event.target.value)}
                >
                  {app.neighbors.map((neighbor) => (
                    <option key={neighbor._id} value={neighbor._id}>
                      {neighbor.firstName}
                      {neighbor.role === "admin" ? " (admin)" : ""}
                    </option>
                  ))}
                </select>
              ) : (
                <UserButton />
              )}
              {DEMO_MODE ? (
                <Button variant="ghost" size="sm" onClick={() => app.signOut()}>
                  Sign out
                </Button>
              ) : null}
            </>
          ) : (
            <Button asChild size="sm">
              <Link href={DEMO_MODE ? "/sign-in" : "/sign-in"}>Sign in</Link>
            </Button>
          )}

          {nav.length > 0 ? (
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="md:hidden">
                  <Menu />
                  <span className="sr-only">Open menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>LendLoop</SheetTitle>
                </SheetHeader>
                <div className="flex flex-col gap-2 p-4">
                  {nav.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="rounded-lg px-3 py-2 text-sm hover:bg-muted"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </SheetContent>
            </Sheet>
          ) : null}
        </div>
      </div>
    </header>
  );
}
