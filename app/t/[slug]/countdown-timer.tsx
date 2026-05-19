"use client";

import { useEffect, useState } from "react";

function formatRemaining(ms: number): string {
  if (ms <= 0) return "Closed";
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  if (minutes > 0) return `${minutes}m ${seconds}s left`;
  return `${seconds}s left`;
}

export function CountdownTimer({ closesAt }: { closesAt: string }) {
  const target = new Date(closesAt).getTime();
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const remaining = target - now;
  const urgent = remaining > 0 && remaining < 60_000;

  return (
    <div
      className={
        "rounded-full px-4 py-2 text-sm font-bold ring-2 ring-foreground/10 " +
        (remaining <= 0
          ? "bg-white text-foreground/60"
          : urgent
          ? "bg-brand-orange text-white"
          : "bg-brand-sky text-foreground")
      }
      aria-live="polite"
    >
      {formatRemaining(remaining)}
    </div>
  );
}
