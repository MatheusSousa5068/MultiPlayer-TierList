-- 0003_participant_rpcs.sql — participant-facing RPCs
--
-- All functions are SECURITY DEFINER and take session_token as their auth
-- mechanism. Each function asserts:
--   * the tier list is currently open (closed_at is null and now() < closes_at)
--   * the participant is not kicked
--   * item_id / tier_id belong to the same tier_list as the participant
--
-- search_path is pinned to a known schema to defuse search-path attacks on
-- SECURITY DEFINER functions.

-- =========================================================
-- join_tier_list
-- =========================================================
-- Insert a new participant. Returns the session_token.
-- Token is generated server-side; client passes only slug + display_name.
create or replace function public.join_tier_list(
  p_slug text,
  p_display_name text
) returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tier_list_id uuid;
  v_closes_at timestamptz;
  v_closed_at timestamptz;
  v_token text;
  v_name text;
begin
  v_name := trim(p_display_name);
  if v_name is null or v_name = '' then
    raise exception 'display_name required' using errcode = '22023';
  end if;
  if length(v_name) > 40 then
    raise exception 'display_name too long' using errcode = '22023';
  end if;

  select id, closes_at, closed_at
    into v_tier_list_id, v_closes_at, v_closed_at
    from tier_lists
    where slug = p_slug;

  if v_tier_list_id is null then
    raise exception 'tier list not found' using errcode = 'P0002';
  end if;

  if v_closed_at is not null or now() >= v_closes_at then
    raise exception 'voting is closed' using errcode = 'P0001';
  end if;

  -- token from two random UUIDs, url-safe (no pgcrypto required)
  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_token := substring(v_token, 1, 40);

  insert into participants (tier_list_id, display_name, session_token)
  values (v_tier_list_id, v_name, v_token);

  return v_token;
exception
  when unique_violation then
    raise exception 'display_name already taken' using errcode = '23505';
end;
$$;

revoke all on function public.join_tier_list(text, text) from public;
grant execute on function public.join_tier_list(text, text) to anon, authenticated;

-- =========================================================
-- get_my_participant
-- =========================================================
-- Resolve a session_token → participant row + tier_list status. Returns null
-- (no rows) if the token is invalid. The kicked flag is included so the
-- client can render the kicked screen.
create or replace function public.get_my_participant(
  p_session_token text
) returns table (
  participant_id uuid,
  tier_list_id uuid,
  tier_list_slug text,
  display_name text,
  kicked boolean,
  closed boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  return query
    select
      p.id,
      p.tier_list_id,
      tl.slug,
      p.display_name,
      p.kicked,
      (tl.closed_at is not null or now() >= tl.closes_at) as closed
    from participants p
    join tier_lists tl on tl.id = p.tier_list_id
    where p.session_token = p_session_token;
end;
$$;

revoke all on function public.get_my_participant(text) from public;
grant execute on function public.get_my_participant(text) to anon, authenticated;

-- =========================================================
-- upsert_ranking
-- =========================================================
-- Place or move an item into a tier. Validates that the item and tier both
-- belong to the participant's tier_list, that the list is open, and that
-- the participant is not kicked.
create or replace function public.upsert_ranking(
  p_session_token text,
  p_item_id uuid,
  p_tier_id uuid
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_participant_id uuid;
  v_tier_list_id uuid;
  v_kicked boolean;
  v_closes_at timestamptz;
  v_closed_at timestamptz;
begin
  select p.id, p.tier_list_id, p.kicked, tl.closes_at, tl.closed_at
    into v_participant_id, v_tier_list_id, v_kicked, v_closes_at, v_closed_at
    from participants p
    join tier_lists tl on tl.id = p.tier_list_id
    where p.session_token = p_session_token;

  if v_participant_id is null then
    raise exception 'invalid session_token' using errcode = '28000';
  end if;
  if v_kicked then
    raise exception 'participant kicked' using errcode = '42501';
  end if;
  if v_closed_at is not null or now() >= v_closes_at then
    raise exception 'voting is closed' using errcode = 'P0001';
  end if;

  -- item and tier must both belong to the same tier_list as the participant
  if not exists (
    select 1 from items where id = p_item_id and tier_list_id = v_tier_list_id
  ) then
    raise exception 'item not in this tier list' using errcode = '23503';
  end if;
  if not exists (
    select 1 from tiers where id = p_tier_id and tier_list_id = v_tier_list_id
  ) then
    raise exception 'tier not in this tier list' using errcode = '23503';
  end if;

  insert into rankings (participant_id, item_id, tier_id, updated_at)
  values (v_participant_id, p_item_id, p_tier_id, now())
  on conflict (participant_id, item_id)
  do update set tier_id = excluded.tier_id, updated_at = now();
end;
$$;

revoke all on function public.upsert_ranking(text, uuid, uuid) from public;
grant execute on function public.upsert_ranking(text, uuid, uuid) to anon, authenticated;

-- =========================================================
-- delete_ranking
-- =========================================================
-- Remove a participant's ranking for an item (drag back to unranked).
create or replace function public.delete_ranking(
  p_session_token text,
  p_item_id uuid
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_participant_id uuid;
  v_kicked boolean;
  v_closes_at timestamptz;
  v_closed_at timestamptz;
begin
  select p.id, p.kicked, tl.closes_at, tl.closed_at
    into v_participant_id, v_kicked, v_closes_at, v_closed_at
    from participants p
    join tier_lists tl on tl.id = p.tier_list_id
    where p.session_token = p_session_token;

  if v_participant_id is null then
    raise exception 'invalid session_token' using errcode = '28000';
  end if;
  if v_kicked then
    raise exception 'participant kicked' using errcode = '42501';
  end if;
  if v_closed_at is not null or now() >= v_closes_at then
    raise exception 'voting is closed' using errcode = 'P0001';
  end if;

  delete from rankings
   where participant_id = v_participant_id and item_id = p_item_id;
end;
$$;

revoke all on function public.delete_ranking(text, uuid) from public;
grant execute on function public.delete_ranking(text, uuid) to anon, authenticated;
