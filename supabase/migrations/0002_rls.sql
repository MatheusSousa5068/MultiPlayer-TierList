-- 0002_rls.sql — Row Level Security policies
--
-- Model:
--   * Owner reads/writes their own tier_lists, tiers, items via auth.uid().
--   * Anon (and authed non-owners) can SELECT tier_lists, tiers, items — the
--     slug is the public gate; the app filters by slug.
--   * Participants table: anon may SELECT (so the app can detect kicked state
--     and look up a participant by session_token), but writes go through
--     SECURITY DEFINER RPCs only. Owner can read all and toggle `kicked`.
--   * Rankings: no direct anon/authed access. All participant CRUD goes
--     through RPCs. Owner reads all rankings for their lists.

alter table tier_lists enable row level security;
alter table tiers enable row level security;
alter table items enable row level security;
alter table participants enable row level security;
alter table rankings enable row level security;

-- =========================================================
-- tier_lists
-- =========================================================

drop policy if exists tier_lists_select_all on tier_lists;
create policy tier_lists_select_all
  on tier_lists for select
  using (true);

drop policy if exists tier_lists_owner_insert on tier_lists;
create policy tier_lists_owner_insert
  on tier_lists for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists tier_lists_owner_update on tier_lists;
create policy tier_lists_owner_update
  on tier_lists for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists tier_lists_owner_delete on tier_lists;
create policy tier_lists_owner_delete
  on tier_lists for delete
  to authenticated
  using (auth.uid() = owner_id);

-- =========================================================
-- tiers
-- =========================================================

drop policy if exists tiers_select_all on tiers;
create policy tiers_select_all
  on tiers for select
  using (true);

drop policy if exists tiers_owner_insert on tiers;
create policy tiers_owner_insert
  on tiers for insert
  to authenticated
  with check (
    exists (
      select 1 from tier_lists tl
      where tl.id = tier_list_id and tl.owner_id = auth.uid()
    )
  );

drop policy if exists tiers_owner_update on tiers;
create policy tiers_owner_update
  on tiers for update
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

drop policy if exists tiers_owner_delete on tiers;
create policy tiers_owner_delete
  on tiers for delete
  to authenticated
  using (
    exists (
      select 1 from tier_lists tl
      where tl.id = tier_list_id and tl.owner_id = auth.uid()
    )
  );

-- =========================================================
-- items
-- =========================================================

drop policy if exists items_select_all on items;
create policy items_select_all
  on items for select
  using (true);

drop policy if exists items_owner_insert on items;
create policy items_owner_insert
  on items for insert
  to authenticated
  with check (
    exists (
      select 1 from tier_lists tl
      where tl.id = tier_list_id and tl.owner_id = auth.uid()
    )
  );

drop policy if exists items_owner_update on items;
create policy items_owner_update
  on items for update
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

drop policy if exists items_owner_delete on items;
create policy items_owner_delete
  on items for delete
  to authenticated
  using (
    exists (
      select 1 from tier_lists tl
      where tl.id = tier_list_id and tl.owner_id = auth.uid()
    )
  );

-- =========================================================
-- participants
-- =========================================================
-- No anon/authed INSERT/UPDATE/DELETE policies. Writes go through RPCs.
-- SELECT is allowed so the app can render the participant list on the
-- admin page and the owner-side realtime channel works. Note: session_token
-- is sensitive — the app must never select it for non-owners; we enforce
-- this at the query layer (always project the safe columns).

drop policy if exists participants_select_all on participants;
create policy participants_select_all
  on participants for select
  using (true);

-- Owner-only update path for kicking (in addition to the RPC). The RPC is
-- the documented path; this policy is a belt-and-suspenders fallback.
drop policy if exists participants_owner_update on participants;
create policy participants_owner_update
  on participants for update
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
-- rankings
-- =========================================================
-- Owner can read all rankings for their own tier_lists. No other direct
-- access: all participant CRUD must go through SECURITY DEFINER RPCs.

drop policy if exists rankings_owner_select on rankings;
create policy rankings_owner_select
  on rankings for select
  to authenticated
  using (
    exists (
      select 1
      from participants p
      join tier_lists tl on tl.id = p.tier_list_id
      where p.id = rankings.participant_id and tl.owner_id = auth.uid()
    )
  );
