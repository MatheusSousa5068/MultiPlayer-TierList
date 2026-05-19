# PLAN.md — Build Plan

Work top to bottom. Check boxes as you go. Stop at the end of each phase, summarize, and wait for the user before proceeding. If a step is blocked or unclear, ask — do not improvise around `CLAUDE.md` rules.

---

## Phase 0 — Scaffold
- [x] `pnpm create next-app@latest` with TS, Tailwind, App Router, `src/` off
- [x] Install: `@supabase/supabase-js`, `@supabase/ssr`, `@dnd-kit/core`, `@dnd-kit/sortable`, `nanoid`, `html-to-image`, `zod`
- [x] Install shadcn/ui and add: `button`, `input`, `card`, `dialog`, `dropdown-menu`, `toast`, `label`, `select`, `textarea`
- [x] Create `lib/supabase/{client,server,admin}.ts`
- [x] `.env.local.example` with the three env vars
- [x] README skeleton: setup, env vars, running migrations, deploy

**Stop. Summarize.**

---

## Phase 1 — Database + RLS
- [x] Migration `0001_init.sql`: all five tables per SPEC
- [x] Migration `0002_rls.sql`: enable RLS on all tables, owner + anon select policies for `tier_lists`/`tiers`/`items`
- [x] Migration `0003_participant_rpcs.sql`:
  - `join_tier_list(slug, display_name) returns session_token`
  - `upsert_ranking(session_token, item_id, tier_id)`
  - `delete_ranking(session_token, item_id)`
  - `get_my_participant(session_token)`
  - All `SECURITY DEFINER`, with explicit checks: list must be open, participant must not be kicked, item/tier must belong to the same list
- [x] Migration `0004_owner_actions.sql`: `kick_participant`, `close_tier_list_now` — `SECURITY DEFINER`, check `auth.uid() = owner_id`
- [x] Run rls-reviewer agent on the three RLS/RPC migrations
- [ ] Generate `lib/supabase/database.types.ts` *(user step — see Phase 1 summary)*

**Stop. Summarize.** The user will manually test RPCs in the Supabase SQL editor before continuing.

---

## Phase 2 — Auth + admin shell
- [x] `/login` with Supabase magic link
- [x] Auth middleware in `middleware.ts` protecting `/dashboard`, `/create`, `/t/*/admin`
- [x] `/dashboard` lists owner's tier lists with status + link
- [x] Sign out

**Stop. Summarize.**

---

## Phase 3 — Tier list creation
- [x] `/create` multi-step form (zod-validated):
  1. title + description
  2. tiers editor (rename, reorder via dnd-kit, color picker, add/remove)
  3. items editor — text, image (Storage upload), or both; bulk add
  4. settings — deadline, aggregation method, participant visibility
- [x] On submit: insert tier_list, tiers, items in a transaction (single RPC `create_tier_list`)
- [x] Generate slug via `nanoid(8)`
- [x] Redirect to `/t/[slug]/admin`

**Stop. Summarize.**

---

## Phase 4 — Participant join + ranking board
- [x] `/t/[slug]` — server-load tier_list, tiers, items
- [x] If `localStorage` has a session_token for this slug, hydrate participant via `get_my_participant`
- [x] Else show name entry → call `join_tier_list`, store token
- [x] `TierBoard` component: tier strips + unranked pool, dnd-kit drag between zones
- [x] Debounced (300ms) `upsert_ranking` on drop; "Saving…" / "Saved" indicator
- [x] `CountdownTimer` to `closes_at`
- [x] Kicked / closed states render correctly

**Stop. Summarize.** Test with 3 browsers.

---

## Phase 5 — Admin page + realtime
- [ ] `/t/[slug]/admin` — verify ownership server-side
- [ ] Subscribe to `participants` (filtered by `tier_list_id`): live list with kick button
- [ ] Subscribe to `rankings`: live vote count
- [ ] "End voting now" → `close_tier_list_now`
- [ ] Kicking propagates to the kicked client within ~1s (closes their channel, clears localStorage on next render)

**Stop. Summarize.**

---

## Phase 6 — Participant visibility modes
- [ ] `private` — current behavior
- [ ] `vote_count` — show "N have voted" on participant view
- [ ] `live_aggregate` — subscribe to rankings, recompute aggregate client-side (debounced 500ms), render read-only board alongside the editable one

**Stop. Summarize.**

---

## Phase 7 — Aggregation + results
- [ ] `lib/aggregate.ts` with `aggregateAveragePosition`, `aggregateWeightedScore`
- [ ] Unit tests for both (vitest) — at minimum: empty input, single participant, tie-breaking, unplaced items
- [ ] Closed-state view on `/t/[slug]`:
  - `average_position` / `weighted_score`: single aggregated board
  - `side_by_side`: tabs or grid of per-participant boards + consensus
- [ ] "Download as PNG" via `html-to-image`
- [ ] Edge Function (or on-read fallback) to set `closed_at` when `now() > closes_at`

**Stop. Summarize.**

---

## Phase 8 — Polish + ship
- [ ] Mobile: verify touch drag, layout at 380px
- [ ] Empty states, error toasts, loading skeletons
- [ ] Rate limiting consideration on `join_tier_list` and `upsert_ranking` (Postgres function-level or Edge Function)
- [ ] README finalized with deploy steps
- [ ] Manual run of all 7 acceptance criteria in SPEC.md

**Done.**
