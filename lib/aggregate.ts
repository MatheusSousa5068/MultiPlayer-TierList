// Bradley-Terry-Luce ranking engine
//
// Input: raw pairwise win/loss counts from the database.
// Output: item → tier placements using percentile bucketing (never collapses
// to middle), plus per-item controversy scores.
//
// Algorithm overview:
//   1. BTL-MLE: iteratively estimate log-strength μ for each item from the
//      win matrix until convergence (gradient ascent on log-likelihood).
//   2. Conservative display score: μ - σ where σ is approximated from the
//      Fisher information of the MLE (items with few comparisons stay wide).
//   3. Percentile bucketing: items are sorted by display score and assigned
//      to tiers by percentile band. "Everything B tier" is impossible.
//   4. Controversy: pairwise disagreement rate — high when a and b are
//      evenly split across comparisons.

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

export type PairwiseRow = {
  itemAId: string;
  itemBId: string;
  aWins: number;
  bWins: number;
};

export type ItemScore = {
  itemId: string;
  mu: number;
  sigma: number;
  displayScore: number; // mu - sigma
  comparisonCount: number;
  controversy: number; // [0, 1] — 1 = perfectly split
};

export type AggregatedResult = {
  placements: Record<string, string>; // itemId → tierId
  participantCount: number;
  itemScores: Record<string, ItemScore>; // itemId → score details
};

// ---------------------------------------------------------------------------
// BTL-MLE estimation
// ---------------------------------------------------------------------------
// Converges in 30–100 iterations for typical tier lists.
// items with zero comparisons get μ=0, σ=∞ (placed in last tier).

function estimateBTL(
  pairwise: PairwiseRow[],
  itemIds: string[],
  maxIter = 100,
  tol = 1e-6
): Map<string, { mu: number; sigma: number; comparisons: number }> {
  const n = itemIds.length;
  const idx = new Map(itemIds.map((id, i) => [id, i]));

  // W[i][j] = weighted wins of item i over item j
  const W: Float64Array[] = Array.from({ length: n }, () => new Float64Array(n));
  const comparisons = new Float64Array(n); // total comparison weight per item

  for (const { itemAId, itemBId, aWins, bWins } of pairwise) {
    const i = idx.get(itemAId);
    const j = idx.get(itemBId);
    if (i === undefined || j === undefined) continue;
    W[i][j] += aWins;
    W[j][i] += bWins;
    comparisons[i] += aWins + bWins;
    comparisons[j] += aWins + bWins;
  }

  // Initialize strengths γ = exp(μ) = 1 for all items
  const gamma = new Float64Array(n).fill(1);

  for (let iter = 0; iter < maxIter; iter++) {
    const gammaNew = new Float64Array(n);

    for (let i = 0; i < n; i++) {
      let numerator = 0;
      let denominator = 0;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const total = W[i][j] + W[j][i];
        if (total === 0) continue;
        numerator += W[i][j];
        denominator += total / (gamma[i] + gamma[j]);
      }
      gammaNew[i] = numerator === 0 ? 1e-8 : numerator / denominator;
    }

    // Normalize so geometric mean = 1 (anchors the scale)
    const logSum = gammaNew.reduce((s, g) => s + Math.log(Math.max(g, 1e-15)), 0);
    const logMean = logSum / n;
    const scale = Math.exp(-logMean);
    for (let i = 0; i < n; i++) gammaNew[i] *= scale;

    // Check convergence
    let maxDelta = 0;
    for (let i = 0; i < n; i++) {
      maxDelta = Math.max(maxDelta, Math.abs(gammaNew[i] - gamma[i]));
      gamma[i] = gammaNew[i];
    }
    if (maxDelta < tol) break;
  }

  // Fisher information approximation for σ:
  //   I(μᵢ) ≈ Σⱼ (total_ij · P(i>j) · P(j>i))
  //   σᵢ ≈ 1 / sqrt(I(μᵢ))
  const result = new Map<string, { mu: number; sigma: number; comparisons: number }>();

  for (let i = 0; i < n; i++) {
    let fisher = 0;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const total = W[i][j] + W[j][i];
      if (total === 0) continue;
      const pij = gamma[i] / (gamma[i] + gamma[j]);
      fisher += total * pij * (1 - pij);
    }
    const mu = Math.log(Math.max(gamma[i], 1e-15));
    const sigma = fisher > 0 ? 1 / Math.sqrt(fisher) : 10; // wide if unobserved
    result.set(itemIds[i], { mu, sigma, comparisons: comparisons[i] });
  }

  return result;
}

// ---------------------------------------------------------------------------
// Controversy score
// ---------------------------------------------------------------------------
// For each item: average pairwise disagreement across all opponents.
// controversy = 1 means every opponent split perfectly 50/50.

function computeControversy(
  pairwise: PairwiseRow[],
  itemIds: string[]
): Map<string, number> {
  const itemSet = new Set(itemIds);
  const totals = new Map<string, { disagree: number; total: number }>();

  for (const id of itemIds) totals.set(id, { disagree: 0, total: 0 });

  for (const { itemAId, itemBId, aWins, bWins } of pairwise) {
    if (!itemSet.has(itemAId) || !itemSet.has(itemBId)) continue;
    const total = aWins + bWins;
    if (total === 0) continue;
    // min(a,b)/total measures how split this pairing is (0 = consensus, 0.5 = perfect split)
    const split = (2 * Math.min(aWins, bWins)) / total; // [0, 1]
    totals.get(itemAId)!.disagree += split;
    totals.get(itemAId)!.total += 1;
    totals.get(itemBId)!.disagree += split;
    totals.get(itemBId)!.total += 1;
  }

  const result = new Map<string, number>();
  for (const [id, { disagree, total }] of totals) {
    result.set(id, total > 0 ? disagree / total : 0);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Percentile-based tier assignment
// ---------------------------------------------------------------------------
// Tier bands (by cumulative percentile, best → worst):
//   top 10% → tier[0] (S), next 15% → tier[1] (A), etc.
// Exact fractions are distributed so every tier gets at least 1 item when
// there are enough items. With fewer items than tiers, top items fill top tiers.

const TIER_PERCENTILE_BANDS = [0.10, 0.25, 0.45, 0.65, 0.85, 1.0];

function assignTiersByPercentile(
  sortedItemIds: string[], // sorted best → worst by display_score
  tiers: TierMeta[]
): Record<string, string> {
  const sorted = [...tiers].sort((a, b) => a.position - b.position);
  const n = sortedItemIds.length;
  const placements: Record<string, string> = {};

  if (n === 0) return placements;

  // Build cut points: how many items belong to each tier
  const tierCount = sorted.length;
  const bands =
    tierCount <= TIER_PERCENTILE_BANDS.length
      ? TIER_PERCENTILE_BANDS.slice(0, tierCount)
      : Array.from({ length: tierCount }, (_, i) => (i + 1) / tierCount);

  // Normalize so last band = 1.0
  const lastBand = bands[bands.length - 1];
  const normalizedBands = bands.map((b) => b / lastBand);

  let cursor = 0;
  for (let t = 0; t < tierCount; t++) {
    const cutoff = Math.round(normalizedBands[t] * n);
    const end = t === tierCount - 1 ? n : cutoff;
    for (let k = cursor; k < end; k++) {
      placements[sortedItemIds[k]] = sorted[t].id;
    }
    cursor = end;
  }

  // Any remainder (rounding edge case) → last tier
  for (let k = cursor; k < n; k++) {
    placements[sortedItemIds[k]] = sorted[tierCount - 1].id;
  }

  return placements;
}

// ---------------------------------------------------------------------------
// Main export: BTL aggregation from pairwise rows
// ---------------------------------------------------------------------------

export function aggregateBTL(
  pairwise: PairwiseRow[],
  tiers: TierMeta[],
  items: ItemMeta[],
  participantCount: number
): AggregatedResult {
  const itemIds = items.map((it) => it.id);
  const sortedTiers = [...tiers].sort((a, b) => a.position - b.position);
  const lastTier = sortedTiers[sortedTiers.length - 1];

  if (itemIds.length === 0 || sortedTiers.length === 0) {
    return { placements: {}, participantCount, itemScores: {} };
  }

  const btl = estimateBTL(pairwise, itemIds);
  const controversy = computeControversy(pairwise, itemIds);

  // Build ItemScore records
  const itemScoresMap: Record<string, ItemScore> = {};
  for (const id of itemIds) {
    const s = btl.get(id) ?? { mu: 0, sigma: 10, comparisons: 0 };
    itemScoresMap[id] = {
      itemId: id,
      mu: s.mu,
      sigma: s.sigma,
      displayScore: s.mu - s.sigma,
      comparisonCount: s.comparisons,
      controversy: controversy.get(id) ?? 0,
    };
  }

  // Sort items best → worst by display score
  const sortedItemIds = [...itemIds].sort(
    (a, b) => itemScoresMap[b].displayScore - itemScoresMap[a].displayScore
  );

  // Items with zero comparisons go to the last tier — separate them out
  const ranked = sortedItemIds.filter((id) => itemScoresMap[id].comparisonCount > 0);
  const unranked = sortedItemIds.filter((id) => itemScoresMap[id].comparisonCount === 0);

  const placements = assignTiersByPercentile(ranked, sortedTiers);
  for (const id of unranked) {
    placements[id] = lastTier.id;
  }

  return { placements, participantCount, itemScores: itemScoresMap };
}

// ---------------------------------------------------------------------------
// Legacy export — kept so existing call sites compile during migration.
// Pages that already imported this will switch to aggregateBTL; this shim
// prevents a build break if any path still reaches it.
// ---------------------------------------------------------------------------

export function aggregateAveragePosition(
  rankings: RankingRow[],
  tiers: TierMeta[],
  items: ItemMeta[]
): { placements: Record<string, string>; participantCount: number } {
  const sortedTiers = [...tiers].sort((a, b) => a.position - b.position);
  const tierById = new Map(sortedTiers.map((t) => [t.id, t]));
  const lastTier = sortedTiers[sortedTiers.length - 1];
  const participantIds = new Set(rankings.map((r) => r.participantId));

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
    if (!positions?.length) { placements[item.id] = lastTier.id; continue; }
    const mean = positions.reduce((a, b) => a + b, 0) / positions.length;
    let best = sortedTiers[0];
    let bestDist = Math.abs(best.position - mean);
    for (const tier of sortedTiers) {
      const dist = Math.abs(tier.position - mean);
      if (dist < bestDist) { best = tier; bestDist = dist; }
    }
    placements[item.id] = best.id;
  }

  return { placements, participantCount: participantIds.size };
}
