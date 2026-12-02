"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AuthGate } from "@/components/auth-gate";
import { ToolForm } from "@/components/tool-form";
import { useAppApi } from "@/lib/app-api";
import { errorMessage } from "@/lib/format";

export default function NewListingPage() {
  const app = useAppApi();
  const router = useRouter();

  return (
    <AuthGate>
      <div className="mx-auto grid max-w-xl gap-6">
        <div>
          <h1 className="font-heading text-3xl">List a tool</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Keep the description practical: size, missing parts, and how to pick it up.
          </p>
        </div>
        <ToolForm
          submitLabel="Publish listing"
          onSubmit={async (input) => {
            try {
              await app.createTool(input);
              toast.success("Listed.");
              router.push("/listings");
            } catch (error) {
              throw new Error(errorMessage(error));
            }
          }}
        />
      </div>
    </AuthGate>
  );
}
