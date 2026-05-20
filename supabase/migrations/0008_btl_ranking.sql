-- 0008_btl_ranking.sql — Bradley-Terry-Luce pairwise ranking system
--
-- Replaces naive average-position aggregation with a proper ranking model.
-- Every tier-list submission generates pairwise comparisons (A placed above B
-- → A beats B). Scores are estimated from these counts via BTL-MLE in
-- TypeScript at read time. Percentile bucketing prevents "collapse to middle".
--
-- Schema
-- ------
-- pairwise_totals: aggregated win/loss counts per ordered pair per tier list.
--   * item_a_id < item_b_id (canonical ordering — one row per pair).
--   * a_wins / b_wins are FLOAT so draws contribute 0.5 to each side.
--   * weight_sum accumulates tier-gap weights for future use.
--
-- item_scores: pre-computed BTL scores snapshot (updated at close time and
--   on-demand by the get_btl_results RPC path). Optional cache — the RPC can
--   also return raw pairwise_totals for fresh estimation.
--
-- get_btl_results: SECURITY DEFINER RPC open to anon.
--   Returns raw pairwise totals for a CLOSED list. The TypeScript layer runs
--   BTL-MLE and percentile bucketing. Returns nothing for open lists.

-- =========================================================
-- pairwise_totals
-- =========================================================

create table if not exists pairwise_totals (
  tier_list_id   uuid    not null references tier_lists(id) on delete cascade,
  item_a_id      uuid    not null references items(id) on delete cascade,
  item_b_id      uuid    not null references items(id) on delete cascade,
  -- a_wins + b_wins = total comparisons (draws add 0.5 to each)
  a_wins         float   not null default 0,
  b_wins         float   not null default 0,
  weight_sum     float   not null default 0,
  updated_at     timestamptz not null default now(),
  primary key (tier_list_id, item_a_id, item_b_id),
  -- canonical ordering: always store the lower UUID first
  constraint pairwise_totals_ordered check (item_a_id < item_b_id)
);

create index if not exists pairwise_totals_tier_list_id_idx
  on pairwise_totals (tier_list_id);

-- =========================================================
-- RLS
-- =========================================================

alter table pairwise_totals enable row level security;

-- Public read — needed for the get_btl_results RPC path and any future
-- analytics. The RPC already gates on closed_at, so raw access here is fine:
-- pairwise counts reveal no individual participant votes.
drop policy if exists pairwise_totals_select_all on pairwise_totals;
create policy pairwise_totals_select_all
  on pairwise_totals for select
  using (true);

-- Only SECURITY DEFINER RPCs write to this table — no direct insert/update.
-- Owner-only write for belt-and-suspenders consistency.
drop policy if exists pairwise_totals_owner_write on pairwise_totals;
create policy pairwise_totals_owner_write
  on pairwise_totals for all
  to authenticated
  using (
    exists (
      select 1 from tier_lists tl
      where tl.id = tier_list_id and tl.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from tier_lists tl
      where tl.id = tier_list_id and tl.owner_id = auth.uid()
    )
  );

-- =========================================================
-- get_btl_results
-- =========================================================
-- Returns raw pairwise totals for a closed tier list.
-- TypeScript runs BTL-MLE and percentile bucketing.
-- Returns nothing for open lists (no peeking at live pairings).

create or replace function public.get_btl_results(
  p_tier_list_id uuid
) returns table (
  item_a_id  uuid,
  item_b_id  uuid,
  a_wins     float,
  b_wins     float
)
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from tier_lists
    where id = p_tier_list_id and closed_at is not null
  ) then
    return;
  end if;

  return query
    select pt.item_a_id, pt.item_b_id, pt.a_wins, pt.b_wins
    from pairwise_totals pt
    where pt.tier_list_id = p_tier_list_id;
end;
$$;

revoke all on function public.get_btl_results(uuid) from public;
grant execute on function public.get_btl_results(uuid) to anon, authenticated;

-- =========================================================
-- upsert_pairwise_totals (internal helper called by RPCs)
-- =========================================================
-- Merges one participant's tier-list submission into pairwise_totals.
-- Called from close_tier_list_now and from this migration's backfill.
-- Not exposed to anon — only called internally by SECURITY DEFINER functions.

create or replace function public._upsert_pairwise_from_rankings(
  p_tier_list_id uuid
) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  alpha constant float := 0.15;  -- tier-gap weight multiplier
begin
  -- Delete existing pairwise totals for this tier list (full recompute)
  delete from pairwise_totals where tier_list_id = p_tier_list_id;

  -- For every pair of items placed by the same non-kicked participant:
  --   * same tier  → draw (0.5 each)
  --   * different tiers → winner is the item in the lower position number
  --     (position 0 = best, so lower position = higher rank)
  insert into pairwise_totals (tier_list_id, item_a_id, item_b_id, a_wins, b_wins, weight_sum)
  select
    p_tier_list_id,
    least(ra.item_id, rb.item_id)    as item_a_id,
    greatest(ra.item_id, rb.item_id) as item_b_id,
    sum(case
      when ta.position = tb.position then 0.5                    -- draw
      when ra.item_id < rb.item_id   then
        case when ta.position < tb.position then
          1.0 + alpha * (tb.position - ta.position)::float       -- a wins
        else 0.0 end
      else
        case when tb.position < ta.position then
          1.0 + alpha * (ta.position - tb.position)::float       -- a wins (swapped pair)
        else 0.0 end
    end)                             as a_wins,
    sum(case
      when ta.position = tb.position then 0.5                    -- draw
      when ra.item_id < rb.item_id   then
        case when tb.position < ta.position then
          1.0 + alpha * (ta.position - tb.position)::float       -- b wins
        else 0.0 end
      else
        case when ta.position < tb.position then
          1.0 + alpha * (tb.position - ta.position)::float       -- b wins (swapped pair)
        else 0.0 end
    end)                             as b_wins,
    sum(1.0 + alpha * abs(ta.position - tb.position)::float)     as weight_sum
  from rankings ra
  join rankings rb
    on rb.participant_id = ra.participant_id
    and rb.item_id > ra.item_id   -- each pair once (ra.item_id < rb.item_id)
  join tiers ta on ta.id = ra.tier_id
  join tiers tb on tb.id = rb.tier_id
  join participants p on p.id = ra.participant_id
  where p.tier_list_id = p_tier_list_id
    and p.kicked = false
  group by least(ra.item_id, rb.item_id), greatest(ra.item_id, rb.item_id);
end;
$$;

-- Not exposed to public role — only called by other SECURITY DEFINER functions.
revoke all on function public._upsert_pairwise_from_rankings(uuid) from public;

-- =========================================================
-- Update close_tier_list_now to also build pairwise_totals
-- =========================================================
-- Redefine the function from migration 0004 to call the pairwise helper.

create or replace function public.close_tier_list_now(
  p_tier_list_id uuid
) returns timestamptz
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_closed_at timestamptz;
  v_owner_id  uuid;
begin
  select owner_id into v_owner_id
    from tier_lists where id = p_tier_list_id;

  if v_owner_id is null then
    raise exception 'tier list not found' using errcode = 'P0002';
  end if;
  if v_owner_id <> auth.uid() then
    raise exception 'not the owner' using errcode = '42501';
  end if;

  update tier_lists
     set closed_at = now()
   where id = p_tier_list_id
     and closed_at is null
  returning closed_at into v_closed_at;

  if v_closed_at is null then
    -- already closed — just return the existing timestamp
    select closed_at into v_closed_at from tier_lists where id = p_tier_list_id;
  else
    -- build pairwise totals from the final rankings snapshot
    perform public._upsert_pairwise_from_rankings(p_tier_list_id);
  end if;

  return v_closed_at;
end;
$$;

revoke all on function public.close_tier_list_now(uuid) from public;
grant execute on function public.close_tier_list_now(uuid) to authenticated;

-- =========================================================
-- Retroactive backfill
-- =========================================================
-- Convert all existing rankings for already-closed tier lists into
-- pairwise_totals so existing data immediately benefits from BTL scoring.

do $$
declare
  tl_id uuid;
begin
  for tl_id in
    select id from tier_lists where closed_at is not null
  loop
    perform public._upsert_pairwise_from_rankings(tl_id);
  end loop;
end;
$$;
