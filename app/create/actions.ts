"use server";

import { nanoid } from "nanoid";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createTierListSchema, type CreateTierListInput } from "@/lib/schemas/tier-list";

export type CreateResult =
  | { status: "ok"; slug: string }
  | { status: "error"; message: string };

const MAX_SLUG_RETRIES = 3;

export async function createTierList(input: CreateTierListInput): Promise<CreateResult> {
  const parsed = createTierListSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { status: "error", message: "Not signed in" };
  }

  let resolvedSlug: string | null = null;
  let lastError: string | null = null;

  for (let attempt = 0; attempt < MAX_SLUG_RETRIES; attempt++) {
    const slug = nanoid(8);
    const payload = {
      ...parsed.data,
      slug,
      tiers: parsed.data.tiers.map((t, i) => ({ ...t, position: i })),
      items: parsed.data.items.map((it, i) => ({ ...it, position: i })),
    };
    // reason: create_tier_list is defined in migration 0005; regenerate
    // lib/supabase/database.types.ts after applying it to remove this cast.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.rpc as any)("create_tier_list", {
      p_payload: payload,
    });
    if (!error) {
      resolvedSlug = (data as string) ?? slug;
      break;
    }
    if (error.message.includes("slug already exists")) {
      lastError = error.message;
      continue;
    }
    return { status: "error", message: error.message };
  }

  if (!resolvedSlug) {
    return { status: "error", message: lastError ?? "Could not allocate a slug — try again" };
  }

  redirect(`/t/${resolvedSlug}/admin`);
}
