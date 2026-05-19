"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sendMagicLink, type LoginResult } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<LoginResult | null>(null);

  function onSubmit(formData: FormData) {
    startTransition(async () => {
      const r = await sendMagicLink(formData);
      setResult(r);
    });
  }

  if (result?.status === "ok") {
    return (
      <div className="space-y-2">
        <p className="text-sm">
          Magic link sent to <strong>{result.email}</strong>. Check your inbox.
        </p>
        <Button variant="outline" onClick={() => setResult(null)}>
          Use a different email
        </Button>
      </div>
    );
  }

  return (
    <form action={onSubmit} className="space-y-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
        />
      </div>
      {result?.status === "error" ? (
        <p className="text-sm text-destructive">{result.message}</p>
      ) : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Sending…" : "Send magic link"}
      </Button>
    </form>
  );
}
