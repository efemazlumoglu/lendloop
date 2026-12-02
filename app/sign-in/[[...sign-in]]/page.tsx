"use client";

import { SignIn } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DEMO_MODE } from "@/lib/config";
import { useAppApi } from "@/lib/app-api";

export default function SignInPage() {
  const app = useAppApi();
  const router = useRouter();

  if (!DEMO_MODE) {
    return (
      <div className="flex justify-center py-6">
        <SignIn />
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-lg gap-4">
      <div>
        <h1 className="font-heading text-3xl">Sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This preview has no Clerk project. Pick a seeded neighbor to walk the
          board. Sam is the admin.
        </p>
      </div>
      <div className="grid gap-3">
        {app.neighbors.map((neighbor) => (
          <Card key={neighbor._id}>
            <CardHeader>
              <CardTitle>{neighbor.firstName}</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                {neighbor.role === "admin" ? "Admin" : "Member"}
              </p>
              <Button
                onClick={() => {
                  app.signIn(neighbor._id);
                  router.push("/browse");
                }}
              >
                Continue as {neighbor.firstName}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
