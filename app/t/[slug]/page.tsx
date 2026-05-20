import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { aggregateBTL, type PairwiseRow } from "@/lib/aggregate";
import { ParticipantView } from "./participant-view";

export const metadata = { title: "Tier list" };

export default async function PublicTierListPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: tierList } = await supabase
    .from("tier_lists")
    .select(
      "id, slug, title, description, aggregation_method, participant_visibility, closes_at, closed_at"
    )
    .eq("slug", slug)
    .maybeSingle();

  if (!tierList) notFound();

  const [{ data: tiers }, { data: items }] = await Promise.all([
    supabase
      .from("tiers")
      .select("id, label, color, position")
      .eq("tier_list_id", tierList.id)
      .order("position", { ascending: true }),
    supabase
      .from("items")
      .select("id, label, image_url, position")
      .eq("tier_list_id", tierList.id)
      .order("position", { ascending: true }),
  ]);

  // Fetch and aggregate results only when the list is closed
  let resultPlacements: Record<string, string> | null = null;
  let itemScores: Record<string, { controversy: number }> = {};
  let participantCount = 0;
  if (tierList.closed_at) {
    // reason: get_btl_results is migration 0008 — may not be in database.types.ts yet
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: rawPairwise } = await (supabase.rpc as any)("get_btl_results", {
      p_tier_list_id: tierList.id,
    });
    // reason: get_participant_count is not yet a typed RPC — inline query
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { count } = await supabase
      .from("participants")
      .select("id", { count: "exact", head: true })
      .eq("tier_list_id", tierList.id)
      .eq("kicked", false);
    participantCount = count ?? 0;
    if (rawPairwise) {
      const pairwise: PairwiseRow[] = rawPairwise.map(
        (r: { item_a_id: string; item_b_id: string; a_wins: number; b_wins: number }) => ({
          itemAId: r.item_a_id,
          itemBId: r.item_b_id,
          aWins: r.a_wins,
          bWins: r.b_wins,
        })
      );
      const result = aggregateBTL(pairwise, tiers ?? [], items ?? [], participantCount);
      resultPlacements = result.placements;
      itemScores = result.itemScores;
    }
  }

  return (
    <main className="container mx-auto max-w-5xl flex-1 p-4 sm:p-6">
      <ParticipantView
        tierList={tierList}
        tiers={tiers ?? []}
        items={items ?? []}
        resultPlacements={resultPlacements}
        itemScores={itemScores}
        participantCount={participantCount}
      />
    </main>
  );
}
