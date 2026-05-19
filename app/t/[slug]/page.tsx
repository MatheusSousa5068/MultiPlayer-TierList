import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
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

  return (
    <main className="container mx-auto max-w-5xl flex-1 p-4 sm:p-6">
      <ParticipantView
        tierList={tierList}
        tiers={tiers ?? []}
        items={items ?? []}
      />
    </main>
  );
}
