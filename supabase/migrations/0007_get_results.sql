-- 0007_get_results.sql — read aggregated results for a closed tier list
--
-- Accessible to anon because the participant page runs without auth.uid().
-- Returns nothing for open lists — no peeking at live rankings.

create or replace function public.get_results(
  p_tier_list_id uuid
) returns table (
  participant_id uuid,
  display_name   text,
  item_id        uuid,
  tier_id        uuid
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from tier_lists
    where id = p_tier_list_id and closed_at is not null
  ) then
    return;
  end if;

  return query
    select r.participant_id, p.display_name, r.item_id, r.tier_id
    from rankings r
    join participants p on p.id = r.participant_id
    where p.tier_list_id = p_tier_list_id
      and p.kicked = false;
end;
$$;

revoke all on function public.get_results(uuid) from public;
grant execute on function public.get_results(uuid) to anon, authenticated;
