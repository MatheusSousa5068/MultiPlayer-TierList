-- 0006_get_my_rankings.sql — participant-facing read of their own rankings.
--
-- Direct SELECT on rankings is owner-only (per 0002_rls.sql). Participants
-- need to read back their own placements on page load. This RPC resolves
-- session_token → participant and returns the (item_id, tier_id) pairs.

create or replace function public.get_my_rankings(
  p_session_token text
) returns table (
  item_id uuid,
  tier_id uuid
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_participant_id uuid;
begin
  select id into v_participant_id
    from participants
    where session_token = p_session_token;

  if v_participant_id is null then
    return;
  end if;

  return query
    select r.item_id, r.tier_id
      from rankings r
      where r.participant_id = v_participant_id;
end;
$$;

revoke all on function public.get_my_rankings(text) from public;
grant execute on function public.get_my_rankings(text) to anon, authenticated;
