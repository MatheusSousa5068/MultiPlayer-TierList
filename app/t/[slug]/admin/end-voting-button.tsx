"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function EndVotingButton({
  tierListId,
  initialClosedAt,
}: {
  tierListId: string;
  initialClosedAt: string | null;
}) {
  const [closedAt, setClosedAt] = useState<string | null>(initialClosedAt);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (closedAt) {
    return (
      <p className="text-sm font-semibold text-muted-foreground">
        Voting ended on{" "}
        {new Date(closedAt).toLocaleString(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        })}
      </p>
    );
  }

  if (!confirming) {
    return (
      <Button variant="destructive" onClick={() => setConfirming(true)}>
        End voting now
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-destructive/10 p-4">
      <p className="flex-1 text-sm font-semibold text-destructive">
        This will lock all rankings immediately and cannot be undone.
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={() => setConfirming(false)}
        >
          Cancel
        </Button>
        <Button
          variant="destructive"
          size="sm"
          disabled={pending}
          onClick={() => {
            startTransition(async () => {
              const supabase = createClient();
              const { data, error } = await supabase.rpc(
                "close_tier_list_now",
                { p_tier_list_id: tierListId }
              );
              if (error) {
                toast.error(error.message);
                setConfirming(false);
                return;
              }
              setClosedAt(data as string);
              setConfirming(false);
            });
          }}
        >
          {pending ? "Ending…" : "Yes, end voting"}
        </Button>
      </div>
    </div>
  );
}
