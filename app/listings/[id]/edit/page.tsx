"use client";

import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { AuthGate } from "@/components/auth-gate";
import { EmptyState, LoadingBlock } from "@/components/empty-state";
import { ToolForm } from "@/components/tool-form";
import { useAppApi } from "@/lib/app-api";
import { useToolDetail } from "@/lib/app-api";
import { errorMessage } from "@/lib/format";

export default function EditListingPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const app = useAppApi();
  const tool = useToolDetail(params.id);

  return (
    <AuthGate>
      {tool === undefined ? (
        <LoadingBlock />
      ) : tool === null || !tool.isOwn ? (
        <EmptyState
          title="You cannot edit that listing"
          body="Members can only change tools they listed themselves."
        />
      ) : (
        <div className="mx-auto grid max-w-xl gap-6">
          <div>
            <h1 className="font-heading text-3xl">Edit listing</h1>
            <p className="mt-2 text-sm text-muted-foreground">{tool.name}</p>
          </div>
          <ToolForm
            initial={tool}
            submitLabel="Save changes"
            onSubmit={async (input) => {
              try {
                await app.updateTool(params.id, input);
                toast.success("Saved.");
                router.push("/listings");
              } catch (error) {
                throw new Error(errorMessage(error));
              }
            }}
          />
        </div>
      )}
    </AuthGate>
  );
}
