-- 0004_owner_actions.sql — owner-only RPCs
--
-- Owner-facing actions. Each function asserts auth.uid() = owner_id of the
-- target tier_list. SECURITY DEFINER is used so the function can write to
-- participants / tier_lists without depending on RLS UPDATE policies.

-- =========================================================
-- kick_participant
-- =========================================================
create or replace function public.kick_participant(
  p_participant_id uuid
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  select tl.owner_id
    into v_owner
    from participants p
    join tier_lists tl on tl.id = p.tier_list_id
    where p.id = p_participant_id;

  if v_owner is null then
    raise exception 'participant not found' using errcode = 'P0002';
  end if;
  if v_owner <> auth.uid() then
    raise exception 'not the owner' using errcode = '42501';
  end if;

  update participants set kicked = true where id = p_participant_id;
end;
$$;

revoke all on function public.kick_participant(uuid) from public;
grant execute on function public.kick_participant(uuid) to authenticated;

-- =========================================================
-- close_tier_list_now
-- =========================================================
-- Sets closed_at = now(). Idempotent: re-running has no effect once closed.
create or replace function public.close_tier_list_now(
  p_tier_list_id uuid
) returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid;
  v_closed_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  select owner_id, closed_at
    into v_owner, v_closed_at
    from tier_lists
    where id = p_tier_list_id;

  if v_owner is null then
    raise exception 'tier list not found' using errcode = 'P0002';
  end if;
  if v_owner <> auth.uid() then
    raise exception 'not the owner' using errcode = '42501';
  end if;

  if v_closed_at is not null then
    return v_closed_at;
  end if;

  update tier_lists set closed_at = now() where id = p_tier_list_id
    returning closed_at into v_closed_at;
  return v_closed_at;
end;
$$;

revoke all on function public.close_tier_list_now(uuid) from public;
grant execute on function public.close_tier_list_now(uuid) to authenticated;
