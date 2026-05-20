import Image from "next/image";
import type { ItemRow, TierRow } from "./participant-view";

const CONTROVERSY_THRESHOLD = 0.35; // items above this get the "Contested" badge

export function ResultsBoard({
  tiers,
  items,
  placements,
  itemScores,
  participantCount,
}: {
  tiers: TierRow[];
  items: ItemRow[];
  placements: Record<string, string>;
  itemScores: Record<string, { controversy: number }>;
  participantCount: number;
}) {
  const sortedTiers = [...tiers].sort((a, b) => a.position - b.position);

  const itemsByTier: Record<string, ItemRow[]> = {};
  const unranked: ItemRow[] = [];
  for (const t of sortedTiers) itemsByTier[t.id] = [];

  for (const item of items) {
    const tierId = placements[item.id];
    if (tierId && itemsByTier[tierId]) {
      itemsByTier[tierId].push(item);
    } else {
      unranked.push(item);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Based on {participantCount} participant{participantCount !== 1 ? "s" : ""} · Bradley-Terry ranking
      </p>

      <div className="space-y-2">
        {sortedTiers.map((tier) => (
          <ResultTierRow
            key={tier.id}
            tier={tier}
            items={itemsByTier[tier.id] ?? []}
            itemScores={itemScores}
          />
        ))}
      </div>

      {unranked.length > 0 ? (
        <div className="mt-4 rounded-3xl border-2 border-dashed border-foreground/20 bg-muted/40 p-4">
          <p className="mb-3 text-sm font-bold uppercase tracking-wide text-foreground/70">
            Unranked ({unranked.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {unranked.map((item) => (
              <ResultItemChip key={item.id} item={item} controversy={0} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ResultTierRow({
  tier,
  items,
  itemScores,
}: {
  tier: TierRow;
  items: ItemRow[];
  itemScores: Record<string, { controversy: number }>;
}) {
  return (
    <div className="flex min-h-24 items-stretch gap-3 rounded-3xl bg-white p-3 ring-2 ring-foreground/10">
      <div
        className="flex w-20 shrink-0 items-center justify-center rounded-2xl text-2xl font-extrabold text-white ring-2 ring-foreground/10"
        style={{ backgroundColor: tier.color ?? "#a1a1aa" }}
      >
        {tier.label}
      </div>
      <div className="flex flex-1 flex-wrap content-start gap-2">
        {items.length === 0 ? (
          <p className="self-center text-sm text-muted-foreground">—</p>
        ) : null}
        {items.map((item) => (
          <ResultItemChip
            key={item.id}
            item={item}
            controversy={itemScores[item.id]?.controversy ?? 0}
          />
        ))}
      </div>
    </div>
  );
}

function ResultItemChip({
  item,
  controversy,
}: {
  item: ItemRow;
  controversy: number;
}) {
  const isContested = controversy >= CONTROVERSY_THRESHOLD;

  return (
    <div className="flex max-w-[14rem] select-none flex-col items-center gap-1">
      <div className="flex max-w-full items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-semibold ring-2 ring-foreground/10 shadow-[0_2px_0_0_rgba(20,20,43,0.08)]">
        {item.image_url ? (
          <Image
            src={item.image_url}
            alt=""
            width={32}
            height={32}
            className="size-8 shrink-0 rounded-full object-cover ring-2 ring-foreground/10"
            unoptimized
          />
        ) : null}
        {item.label ? (
          <span className="truncate">{item.label}</span>
        ) : item.image_url ? null : (
          <span className="text-muted-foreground">item</span>
        )}
      </div>
      {isContested ? (
        <span className="rounded-full bg-brand-orange/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-orange">
          Contested
        </span>
      ) : null}
    </div>
  );
}
