"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

export function JoinForm({
  slug,
  onJoined,
}: {
  slug: string;
  onJoined: (token: string, participantId: string, displayName: string) => void;
}) {
  const [name, setName] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) return;

    startTransition(async () => {
      const supabase = createClient();
      const { data: token, error: joinErr } = await supabase.rpc(
        "join_tier_list",
        { p_slug: slug, p_display_name: trimmed }
      );
      if (joinErr || !token) {
        setError(joinErr?.message ?? "Could not join");
        return;
      }
      const { data: rows, error: getErr } = await supabase.rpc(
        "get_my_participant",
        { p_session_token: token }
      );
      if (getErr) {
        setError(getErr.message);
        return;
      }
      const row = rows?.[0];
      if (!row) {
        setError("Could not resolve participant");
        return;
      }
      onJoined(token, row.participant_id, row.display_name);
    });
  }

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>Enter your name to join</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="display_name">Display name</Label>
            <Input
              id="display_name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={40}
              autoFocus
              autoComplete="off"
              placeholder="e.g. Alex"
            />
          </div>
          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : null}
          <Button
            type="submit"
            className="w-full"
            disabled={pending || !name.trim()}
          >
            {pending ? "Joining…" : "Join"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
