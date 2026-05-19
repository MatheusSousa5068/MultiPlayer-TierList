"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function JoinForm() {
  const router = useRouter();
  const [code, setCode] = useState("");

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) return;
    router.push(`/t/${encodeURIComponent(trimmed)}`);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
      <Input
        id="code"
        name="code"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="abc123xy"
        autoComplete="off"
        aria-label="Join code"
        required
        className="flex-1"
      />
      <Button type="submit" size="lg">
        Join →
      </Button>
    </form>
  );
}
