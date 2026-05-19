-- 0005_create_tier_list.sql — atomic creation RPC + item-images storage bucket
--
-- Owner-facing RPC. Accepts the full tier list payload as JSONB and inserts
-- tier_lists + tiers + items in a single transaction. Returns the new slug.
--
-- Payload shape (validated server-side by zod first, then re-validated here
-- for the things the type system cannot enforce):
--   {
--     slug: text,
--     title: text,
--     description: text | null,
--     aggregation_method: 'average_position' | 'weighted_score' | 'side_by_side',
--     participant_visibility: 'private' | 'live_aggregate' | 'vote_count',
--     closes_at: timestamptz,
--     tiers:  [{ label, color | null, position }],
--     items:  [{ label | null, image_url | null, position }]
--   }

create or replace function public.create_tier_list(
  p_payload jsonb
) returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := auth.uid();
  v_tier_list_id uuid;
  v_slug text;
  v_title text;
  v_description text;
  v_aggregation text;
  v_visibility text;
  v_closes_at timestamptz;
  v_tier jsonb;
  v_item jsonb;
  v_tier_count int := 0;
  v_item_count int := 0;
begin
  if v_owner is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  v_slug        := p_payload->>'slug';
  v_title       := p_payload->>'title';
  v_description := nullif(p_payload->>'description', '');
  v_aggregation := p_payload->>'aggregation_method';
  v_visibility  := p_payload->>'participant_visibility';
  v_closes_at   := (p_payload->>'closes_at')::timestamptz;

  if coalesce(trim(v_slug), '') = '' then
    raise exception 'slug required' using errcode = '22023';
  end if;
  if coalesce(trim(v_title), '') = '' then
    raise exception 'title required' using errcode = '22023';
  end if;
  if v_aggregation not in ('average_position','weighted_score','side_by_side') then
    raise exception 'invalid aggregation_method' using errcode = '22023';
  end if;
  if v_visibility not in ('private','live_aggregate','vote_count') then
    raise exception 'invalid participant_visibility' using errcode = '22023';
  end if;
  if v_closes_at is null or v_closes_at <= now() then
    raise exception 'closes_at must be in the future' using errcode = '22023';
  end if;

  begin
    insert into tier_lists (
      slug, owner_id, title, description,
      aggregation_method, participant_visibility, closes_at
    ) values (
      v_slug, v_owner, v_title, v_description,
      v_aggregation, v_visibility, v_closes_at
    )
    returning id into v_tier_list_id;
  exception
    when unique_violation then
      raise exception 'slug already exists' using errcode = '23505';
  end;

  for v_tier in select * from jsonb_array_elements(coalesce(p_payload->'tiers', '[]'::jsonb))
  loop
    insert into tiers (tier_list_id, label, color, position)
    values (
      v_tier_list_id,
      v_tier->>'label',
      nullif(v_tier->>'color', ''),
      (v_tier->>'position')::int
    );
    v_tier_count := v_tier_count + 1;
  end loop;

  if v_tier_count < 2 then
    raise exception 'at least 2 tiers required' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(coalesce(p_payload->'items', '[]'::jsonb))
  loop
    insert into items (tier_list_id, label, image_url, position)
    values (
      v_tier_list_id,
      nullif(v_item->>'label', ''),
      nullif(v_item->>'image_url', ''),
      (v_item->>'position')::int
    );
    v_item_count := v_item_count + 1;
  end loop;

  if v_item_count < 2 then
    raise exception 'at least 2 items required' using errcode = '22023';
  end if;

  return v_slug;
end;
$$;

revoke all on function public.create_tier_list(jsonb) from public;
grant execute on function public.create_tier_list(jsonb) to authenticated;

-- =========================================================
-- Storage bucket: item-images
-- =========================================================
-- Public-read bucket: rendered in <img src> on the public tier list page.
-- Writes restricted to authenticated users, into a folder named after their
-- auth.uid(). Owners can manage their own files; nobody else can write.

insert into storage.buckets (id, name, public)
values ('item-images', 'item-images', true)
on conflict (id) do nothing;

drop policy if exists "item-images public read" on storage.objects;
create policy "item-images public read"
  on storage.objects for select
  using (bucket_id = 'item-images');

drop policy if exists "item-images owner insert" on storage.objects;
create policy "item-images owner insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'item-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "item-images owner update" on storage.objects;
create policy "item-images owner update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'item-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'item-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "item-images owner delete" on storage.objects;
create policy "item-images owner delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'item-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
