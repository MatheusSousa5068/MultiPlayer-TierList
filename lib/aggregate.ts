export type RankingRow = {
  participantId: string;
  itemId: string;
  tierId: string;
};

export type TierMeta = {
  id: string;
  label: string;
  color: string | null;
  position: number;
};

export type ItemMeta = {
  id: string;
  label: string | null;
  image_url: string | null;
  position: number;
};

export type AggregatedResult = {
  placements: Record<string, string>; // itemId -> tierId
  participantCount: number;
};

export function aggregateAveragePosition(
  rankings: RankingRow[],
  tiers: TierMeta[],
  items: ItemMeta[]
): AggregatedResult {
  const sortedTiers = [...tiers].sort((a, b) => a.position - b.position);
  const tierById = new Map(sortedTiers.map((t) => [t.id, t]));
  const lastTier = sortedTiers[sortedTiers.length - 1];

  // Count distinct participants who placed at least one item
  const participantIds = new Set(rankings.map((r) => r.participantId));
  const participantCount = participantIds.size;

  // Group rankings by itemId
  const byItem = new Map<string, number[]>();
  for (const r of rankings) {
    const tier = tierById.get(r.tierId);
    if (!tier) continue;
    if (!byItem.has(r.itemId)) byItem.set(r.itemId, []);
    byItem.get(r.itemId)!.push(tier.position);
  }

  const placements: Record<string, string> = {};

  for (const item of items) {
    const positions = byItem.get(item.id);
    if (!positions || positions.length === 0) {
      // No one ranked this item — put it in the last tier
      placements[item.id] = lastTier.id;
      continue;
    }

    const mean = positions.reduce((a, b) => a + b, 0) / positions.length;

    // Find the tier whose position is closest to the mean; prefer higher tier on tie
    let best = sortedTiers[0];
    let bestDist = Math.abs(best.position - mean);
    for (const tier of sortedTiers) {
      const dist = Math.abs(tier.position - mean);
      if (dist < bestDist) {
        best = tier;
        bestDist = dist;
      }
    }

    placements[item.id] = best.id;
  }

  return { placements, participantCount };
}
