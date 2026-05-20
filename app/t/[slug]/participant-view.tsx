"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { clearToken, readToken, writeToken } from "@/lib/participant-token";
import { JoinForm } from "./join-form";
import { TierBoard } from "./tier-board";
import { CountdownTimer } from "./countdown-timer";
import { ResultsBoard } from "./results-board";

export type TierRow = {
  id: string;
  label: string;
  color: string | null;
  position: number;
};
export type ItemRow = {
  id: string;
  label: string | null;
  image_url: string | null;
  position: number;
};
export type TierListRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  aggregation_method: string;
  participant_visibility: string;
  closes_at: string;
  closed_at: string | null;
};

type Phase =
  | { kind: "loading" }
  | { kind: "join" }
  | { kind: "active"; participantId: string; displayName: string }
  | { kind: "kicked" }
  | { kind: "closed" };

function isClosed(tl: TierListRow): boolean {
  if (tl.closed_at) return true;
  return new Date(tl.closes_at).getTime() <= Date.now();
}

export function ParticipantView({
  tierList,
  tiers,
  items,
  resultPlacements,
  itemScores,
  participantCount,
}: {
  tierList: TierListRow;
  tiers: TierRow[];
  items: ItemRow[];
  resultPlacements: Record<string, string> | null;
  itemScores: Record<string, { controversy: number }>;
  participantCount: number;
}) {
  const supabase = useMemo(() => createClient(), []);

  // Phase is initialised synchronously so there's no loading flicker and no
  // Strict-Mode double-effect problem. localStorage is safe here because this
  // is a Client Component — it only runs in the browser.
  const [phase, setPhase] = useState<Phase>(
    isClosed(tierList) ? { kind: "closed" } : { kind: "join" }
  );

  const [placements, setPlacements] = useState<Record<string, string | null>>(
    () => Object.fromEntries(items.map((it) => [it.id, null]))
  );
  const tokenRef = useRef<string | null>(null);

  // After hydration, check localStorage for a saved token and switch to loading.
  useEffect(() => {
    if (isClosed(tierList)) return;
    if (readToken(tierList.slug)) setPhase({ kind: "loading" });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Only runs when we found a token in localStorage (phase starts as "loading").
  // Validates the token with the DB and restores existing rankings.
  useEffect(() => {
    if (phase.kind !== "loading") return;

    const token = readToken(tierList.slug)!;
    let cancelled = false;
    tokenRef.current = token;

    Promise.resolve(
      supabase.rpc("get_my_participant", { p_session_token: token })
    ).then(({ data, error }) => {
      if (cancelled) return;
      if (error) {
        toast.error(error.message);
        setPhase({ kind: "join" });
        return;
      }
      const row = data?.[0];
      if (!row) {
        clearToken(tierList.slug);
        tokenRef.current = null;
        setPhase({ kind: "join" });
        return;
      }
      if (row.kicked) {
        clearToken(tierList.slug);
        tokenRef.current = null;
        setPhase({ kind: "kicked" });
        return;
      }
      if (row.closed) {
        setPhase({ kind: "closed" });
        return;
      }
      // reason: get_my_rankings is migration 0006 — types may not include it
      // until the user regenerates database.types.ts. Cast keeps tsc happy.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      Promise.resolve((supabase.rpc as any)("get_my_rankings", { p_session_token: token }))
        .then(
          (rankRes: { data: { item_id: string; tier_id: string }[] | null; error: { message: string } | null }) => {
            if (cancelled) return;
            if (!rankRes.error) {
              const map: Record<string, string | null> = Object.fromEntries(
                items.map((it) => [it.id, null])
              );
              for (const r of rankRes.data ?? []) {
                map[r.item_id] = r.tier_id;
              }
              setPlacements(map);
            }
            setPhase({
              kind: "active",
              participantId: row.participant_id,
              displayName: row.display_name,
            });
          }
        )
        .catch(() => {
          if (!cancelled) {
            setPhase({
              kind: "active",
              participantId: row.participant_id,
              displayName: row.display_name,
            });
          }
        });
    }).catch(() => {
      if (!cancelled) setPhase({ kind: "join" });
    });

    return () => { cancelled = true; };
  }, [phase.kind, supabase, tierList, items]);

  // Auto-flip to closed if the deadline passes while the user is on the page.
  useEffect(() => {
    if (phase.kind !== "active") return;
    const ms = new Date(tierList.closes_at).getTime() - Date.now();
    if (ms <= 0) {
      setPhase({ kind: "closed" });
      return;
    }
    const handle = window.setTimeout(
      () => setPhase({ kind: "closed" }),
      ms + 250
    );
    return () => window.clearTimeout(handle);
  }, [phase.kind, tierList.closes_at]);

  const onJoined = useCallback(
    (token: string, participantId: string, displayName: string) => {
      writeToken(tierList.slug, token);
      tokenRef.current = token;
      setPhase({ kind: "active", participantId, displayName });
    },
    [tierList.slug]
  );

  if (phase.kind === "closed") {
    return (
      <ClosedScreen
        tierList={tierList}
        tiers={tiers}
        items={items}
        resultPlacements={resultPlacements}
        itemScores={itemScores}
        participantCount={participantCount}
      />
    );
  }
  if (phase.kind === "kicked") {
    return <KickedScreen tierList={tierList} />;
  }
  if (phase.kind === "loading") {
    return (
      <div className="py-16 text-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }
  if (phase.kind === "join") {
    return (
      <div className="space-y-4">
        <Header tierList={tierList} />
        <JoinForm slug={tierList.slug} onJoined={onJoined} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Header tierList={tierList} displayName={phase.displayName} />
      <TierBoard
        tiers={tiers}
        items={items}
        placements={placements}
        onPlacementsChange={setPlacements}
        sessionTokenRef={tokenRef}
        onKicked={() => {
          clearToken(tierList.slug);
          tokenRef.current = null;
          setPhase({ kind: "kicked" });
        }}
        onClosed={() => setPhase({ kind: "closed" })}
      />
    </div>
  );
}

function Header({
  tierList,
  displayName,
}: {
  tierList: TierListRow;
  displayName?: string;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
          {tierList.title}
        </h1>
        {tierList.description ? (
          <p className="mt-1 text-sm text-muted-foreground">
            {tierList.description}
          </p>
        ) : null}
        {displayName ? (
          <p className="mt-2 inline-block rounded-full bg-brand-yellow px-3 py-1 text-xs font-bold">
            Voting as {displayName}
          </p>
        ) : null}
      </div>
      <CountdownTimer closesAt={tierList.closes_at} />
    </header>
  );
}

function ClosedScreen({
  tierList,
  tiers,
  items,
  resultPlacements,
  itemScores,
  participantCount,
}: {
  tierList: TierListRow;
  tiers: TierRow[];
  items: ItemRow[];
  resultPlacements: Record<string, string> | null;
  itemScores: Record<string, { controversy: number }>;
  participantCount: number;
}) {
  return (
    <div className="my-8 space-y-6">
      <Card className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-brand-yellow opacity-80"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-10 -left-10 size-32 rounded-full bg-brand-sky opacity-80"
        />
        <CardContent className="relative space-y-2 p-10 text-center">
          <h1 className="text-3xl font-extrabold tracking-tight">
            {tierList.title}
          </h1>
          <p className="text-base text-muted-foreground">
            Voting is closed.{" "}
            {resultPlacements ? "Here are the final results." : "Results will appear here once tallied."}
          </p>
        </CardContent>
      </Card>

      {resultPlacements ? (
        <ResultsBoard
          tiers={tiers}
          items={items}
          placements={resultPlacements}
          itemScores={itemScores}
          participantCount={participantCount}
        />
      ) : null}
    </div>
  );
}

function KickedScreen({ tierList }: { tierList: TierListRow }) {
  return (
    <Card className="relative my-8 overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-brand-pink opacity-90"
      />
      <CardContent className="relative space-y-2 p-10 text-center">
        <h1 className="text-3xl font-extrabold tracking-tight">
          You were removed
        </h1>
        <p className="text-base text-muted-foreground">
          The owner of &ldquo;{tierList.title}&rdquo; removed you from this tier
          list.
        </p>
      </CardContent>
    </Card>
  );
}
