-- 0001_init.sql — initial schema

create extension if not exists pgcrypto;

create table if not exists tier_lists (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  owner_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  description text,
  aggregation_method text not null
    check (aggregation_method in ('average_position','weighted_score','side_by_side')),
  participant_visibility text not null
    check (participant_visibility in ('private','live_aggregate','vote_count')),
  closes_at timestamptz not null,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists tier_lists_owner_id_idx on tier_lists(owner_id);

create table if not exists tiers (
  id uuid primary key default gen_random_uuid(),
  tier_list_id uuid references tier_lists(id) on delete cascade not null,
  label text not null,
  color text,
  position int not null,
  unique (tier_list_id, position)
);

create index if not exists tiers_tier_list_id_idx on tiers(tier_list_id);

create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  tier_list_id uuid references tier_lists(id) on delete cascade not null,
  label text,
  image_url text,
  position int not null,
  check (label is not null or image_url is not null)
);

create index if not exists items_tier_list_id_idx on items(tier_list_id);

create table if not exists participants (
  id uuid primary key default gen_random_uuid(),
  tier_list_id uuid references tier_lists(id) on delete cascade not null,
  display_name text not null,
  session_token text unique not null,
  kicked boolean not null default false,
  created_at timestamptz not null default now(),
  unique (tier_list_id, display_name)
);

create index if not exists participants_tier_list_id_idx on participants(tier_list_id);
create index if not exists participants_session_token_idx on participants(session_token);

create table if not exists rankings (
  participant_id uuid references participants(id) on delete cascade not null,
  item_id uuid references items(id) on delete cascade not null,
  tier_id uuid references tiers(id) on delete cascade not null,
  updated_at timestamptz not null default now(),
  primary key (participant_id, item_id)
);

create index if not exists rankings_item_id_idx on rankings(item_id);
create index if not exists rankings_tier_id_idx on rankings(tier_id);

-- Realtime needs full row payloads for rankings/participants channels
alter table participants replica identity full;
alter table rankings replica identity full;
