# SPEC.md — Multiplayer Tier List

## Overview
A web app where an authenticated **admin** creates a tier list with items, shares a public link, and anonymous **participants** rank those items by drag-and-drop. When voting closes (timer expires or admin ends it), the site shows the aggregated final tier list.

Think `tiermaker.com` + real-time poll.

## Roles
- **Admin** — Supabase Auth account. Creates and configures tier lists. Can kick participants and end voting early.
- **Participant** — anonymous. Joins via public link by entering a display name. Receives a `session_token` stored in `localStorage` so they can return and edit until voting closes.

## Admin configuration at creation
1. **Title** + optional description.
2. **Tiers** — default `S / A / B / C / D / F`, editable: rename, reorder, add, remove, color.
3. **Items** — text-only, image-only, or image + label. Images uploaded to Supabase Storage. Support at least 50 items.
4. **Voting deadline** — timestamp. Admin can also end early.
5. **Aggregation method** (one of):
   - `average_position` — top tier = 0, next = 1, etc. Average each item's positions across participants, snap to nearest tier.
   - `weighted_score` — top tier = N points (N = tier count), decreasing by 1. Sum per item, bucket into tiers roughly evenly.
   - `side_by_side` — show every participant's board plus a consensus board (computed via `average_position`).
6. **Participant visibility during voting** (one of):
   - `private` — each participant sees only their own board.
   - `live_aggregate` — everyone sees current aggregate updating in realtime.
   - `vote_count` — everyone sees only "X have voted."

Items a participant never placed are excluded from that participant's contribution — they are not treated as bottom tier.

## Routes
- `/` — landing. "Create" CTA (auth-gated) + "Join with code" input.
- `/login` — Supabase Auth.
- `/dashboard` — admin's tier lists with status.
- `/create` — multi-step creation form.
- `/t/[slug]` — public page. State machine:
  - **Not joined** → name entry.
  - **Open** → drag-and-drop board for this participant, countdown, save indicator. Other content per `participant_visibility`.
  - **Closed** → final aggregated results per `aggregation_method`.
- `/t/[slug]/admin` — owner-only controls: live participant list, kick buttons, vote count, "End voting now", post-close results.

## Database schema (Postgres / Supabase)

```sql
create table tier_lists (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  owner_id uuid references auth.users(id) not null,
  title text not null,
  description text,
  aggregation_method text not null
    check (aggregation_method in ('average_position','weighted_score','side_by_side')),
  participant_visibility text not null
    check (participant_visibility in ('private','live_aggregate','vote_count')),
  closes_at timestamptz not null,
  closed_at timestamptz,
  created_at timestamptz default now()
);

create table tiers (
  id uuid primary key default gen_random_uuid(),
  tier_list_id uuid references tier_lists(id) on delete cascade,
  label text not null,
  color text,
  position int not null  -- 0 = top
);

create table items (
  id uuid primary key default gen_random_uuid(),
  tier_list_id uuid references tier_lists(id) on delete cascade,
  label text,
  image_url text,
  position int not null
);

create table participants (
  id uuid primary key default gen_random_uuid(),
  tier_list_id uuid references tier_lists(id) on delete cascade,
  display_name text not null,
  session_token text unique not null,
  kicked boolean default false,
  created_at timestamptz default now(),
  unique (tier_list_id, display_name)
);

create table rankings (
  participant_id uuid references participants(id) on delete cascade,
  item_id uuid references items(id) on delete cascade,
  tier_id uuid references tiers(id) on delete cascade,
  updated_at timestamptz default now(),
  primary key (participant_id, item_id)
);
```

## Row Level Security
- `tier_lists` — owner full access; anon `SELECT` by slug only.
- `tiers`, `items` — anon `SELECT` for any tier list (slug is the gate); owner mutates.
- `participants` — anon `INSERT` (join) only into an open list with unique name; participant `SELECT`/`UPDATE` only own row via session-token RPC; owner reads all and toggles `kicked`.
- `rankings` — participant CRUD only own rows, only while list is open and not kicked, via `SECURITY DEFINER` RPC. Owner reads all for their lists.

Participant auth is enforced by RPC, not by RLS (RLS can't see localStorage). The RPCs take `session_token` as a parameter and look up the participant.

## Realtime
- Admin page subscribes to `participants` and `rankings` for its tier list.
- `live_aggregate` mode: public page subscribes to `rankings`, debounced client-side recompute.
- Voting close: scheduled Edge Function (or "compute on first read after `closes_at`") sets `closed_at` so all clients converge.

## Aggregation
Pure functions in `lib/aggregate.ts`:

```ts
type Tier = { id: string; label: string; position: number };
type Ranking = { participantId: string; itemId: string; tierId: string };

function aggregateAveragePosition(items, tiers, rankings): Record<ItemId, TierId>;
function aggregateWeightedScore(items, tiers, rankings): Record<ItemId, TierId>;
// side_by_side returns per-participant boards + average_position result
```

Unplaced items per participant are skipped. Items placed by zero participants land in a synthetic "Unranked" row.

## UX details
- Tiers as horizontal strips; unranked items in a pool below.
- Touch + mouse drag (dnd-kit). `touch-action: none` on draggables.
- Debounced auto-save with "Saving…" / "Saved" indicator.
- Countdown visible on every voting view.
- Kicked participant: realtime channel closes, localStorage cleared, "You were removed" screen.
- Final results: same board layout, plus "Download as PNG" via `html-to-image`.

## Acceptance criteria
1. Admin signs up, creates a tier list with mixed text/image items, shares the link.
2. Three browsers join with different names, produce different rankings, all auto-save.
3. Admin sees participants appear in realtime and can kick one — kicked participant immediately loses access.
4. Admin can end voting before the deadline.
5. After close, everyone sees the same aggregated final tier list per configured method.
6. RLS + RPCs verified: no cross-participant reads/writes; no non-owner mutations of config.
7. Works on mobile with touch drag.