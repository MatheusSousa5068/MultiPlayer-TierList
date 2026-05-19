import { z } from "zod";

export const AGGREGATION_METHODS = [
  "average_position",
  "weighted_score",
  "side_by_side",
] as const;

export const PARTICIPANT_VISIBILITY = [
  "private",
  "live_aggregate",
  "vote_count",
] as const;

export const tierSchema = z.object({
  label: z.string().trim().min(1, "Required").max(20),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable(),
  position: z.number().int().min(0),
});

export const itemSchema = z
  .object({
    label: z.string().trim().max(80).nullable(),
    image_url: z.string().url().nullable(),
    position: z.number().int().min(0),
  })
  .refine(
    (i) => (i.label && i.label.length > 0) || !!i.image_url,
    "Item must have a label or an image"
  );

export const createTierListSchema = z
  .object({
    title: z.string().trim().min(1, "Title required").max(120),
    description: z.string().trim().max(500).nullable(),
    aggregation_method: z.enum(AGGREGATION_METHODS),
    participant_visibility: z.enum(PARTICIPANT_VISIBILITY),
    closes_at: z.string().datetime(),
    tiers: z.array(tierSchema).min(2, "At least 2 tiers").max(20),
    items: z.array(itemSchema).min(2, "At least 2 items").max(200),
  })
  .refine(
    (d) => new Date(d.closes_at).getTime() > Date.now(),
    { message: "Deadline must be in the future", path: ["closes_at"] }
  )
  .refine(
    (d) => new Set(d.tiers.map((t) => t.position)).size === d.tiers.length,
    { message: "Tier positions must be unique", path: ["tiers"] }
  );

export type TierInput = z.infer<typeof tierSchema>;
export type ItemInput = z.infer<typeof itemSchema>;
export type CreateTierListInput = z.infer<typeof createTierListSchema>;

export const DEFAULT_TIERS: { label: string; color: string }[] = [
  { label: "S", color: "#ef4444" },
  { label: "A", color: "#f59e0b" },
  { label: "B", color: "#eab308" },
  { label: "C", color: "#22c55e" },
  { label: "D", color: "#3b82f6" },
  { label: "F", color: "#a855f7" },
];
