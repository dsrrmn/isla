-- Isla Step J: In-game two-player pixel chat, system activity feed,
-- shared island_dishes table, UUID station_decor_id queue FK, and helper perk_enabled.
-- Run AFTER 001_init.sql through 008_helpers_and_cooking.sql. Safe to run again.
-- Note: Layered as 009 (repo already has 004_farming.sql through 008_helpers_and_cooking.sql).
-- Strictly zero emojis, zero mangoes, zero ampalaya, and zero string beans.

-- ---------------------------------------------------------------------------
-- Schema updates (idempotent)
-- ---------------------------------------------------------------------------
alter table public.island_decor
  add column if not exists level smallint not null default 1 check (level between 1 and 5);

alter table public.island_crafting_queue
  add column if not exists station_decor_id uuid references public.island_decor (id) on delete cascade;

alter table public.island_helpers
  add column if not exists perk_enabled boolean not null default true;

do $$
declare
  v_con text;
begin
  select conname into v_con
    from pg_constraint
   where conrelid = 'public.island_helpers'::regclass
     and contype = 'c'
     and pg_get_constraintdef(oid) like '%helper_type%';
  if v_con is not null then
    execute format('alter table public.island_helpers drop constraint %I', v_con);
  end if;
end $$;

alter table public.island_helpers
  add constraint island_helpers_helper_type_check
  check (helper_type in (
    'timber', 'crab', 'ranch_capybara', 'fisher_cat', 'tinker_raccoon', 'sprout_frog', 'butcher_bear'
  ));

-- Shared pantry, gifted dishes, and table-served meals
create table if not exists public.island_dishes (
  id uuid primary key default gen_random_uuid(),
  island_id uuid not null references public.islands (id) on delete cascade,
  recipe_key text not null,
  quality text not null default 'normal' check (quality in ('normal', 'star')),
  cooked_by uuid references auth.users (id) on delete set null,
  shared_to uuid references auth.users (id) on delete set null,
  share_note text not null default '' check (char_length(share_note) <= 60),
  table_decor_id uuid references public.island_decor (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists island_dishes_island_idx on public.island_dishes (island_id, created_at desc);

-- Two-player pixel chat & system activity feed
create table if not exists public.island_chat_messages (
  id uuid primary key default gen_random_uuid(),
  island_id uuid not null references public.islands (id) on delete cascade,
  sender_id uuid references auth.users (id) on delete set null,
  sender_name text not null default 'System' check (char_length(sender_name) <= 40),
  message text not null check (char_length(message) between 1 and 200),
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists island_chat_island_created_idx
  on public.island_chat_messages (island_id, created_at desc);

-- Strict RLS lockdown (read-only for island members; mutations go through RPCs)
alter table public.island_dishes enable row level security;
alter table public.island_chat_messages enable row level security;

drop policy if exists "island_dishes_select" on public.island_dishes;
create policy "island_dishes_select" on public.island_dishes
  for select using (public.is_island_member(island_id));

drop policy if exists "island_chat_select" on public.island_chat_messages;
create policy "island_chat_select" on public.island_chat_messages
  for select using (public.is_island_member(island_id));

-- Add new tables to supabase_realtime publication safely
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'island_dishes'
    ) then
      alter publication supabase_realtime add table public.island_dishes;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'island_chat_messages'
    ) then
      alter publication supabase_realtime add table public.island_chat_messages;
    end if;
  end if;
end $$;

-- 11 tells the game that this file has run
alter table public.islands alter column map_version set default 11;
update public.islands set map_version = 11 where map_version = 10;

-- ---------------------------------------------------------------------------
-- Updated isla_state (adds chat feed & map_version = 11)
-- ---------------------------------------------------------------------------
create or replace function public.isla_state(p_island uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'now', isla_ms(now()),
    'me', auth.uid(),
    'together', isla_together(i.id),
    'island', jsonb_build_object(
      'id', i.id,
      'player1_id', i.player1_id,
      'player2_id', i.player2_id,
      'resources', i.resources,
      'map_version', i.map_version,
      'unlocked_plots', i.unlocked_plots,
      'tools', i.tools,
      'landmarks', i.landmarks,
      'signboard_note', i.signboard_note,
      'signboard_author', i.signboard_author,
      'signboard_updated_at', isla_ms(i.signboard_updated_at),
      'looted_pois', i.looted_pois,
      'repaired_pois', i.repaired_pois,
      'unlocked_blueprints', i.unlocked_blueprints,
      'cabin_built', i.cabin_built,
      'cabin_x', i.cabin_x,
      'cabin_y', i.cabin_y,
      'depleted', i.depleted,
      'planted', i.planted,
      'pool_stock', i.pool_stock,
      'farmland', i.farmland,
      'crops', i.crops,
      'animals', i.animals,
      'production_storage', i.production_storage,
      'buffs', i.buffs,
      'extra_helpers', i.extra_helpers,
      'helper_perks', i.helper_perks,
      'cooking_mastery', i.cooking_mastery,
      'pantry', i.pantry,
      'shared_plate', i.shared_plate,
      'food_buffs', i.food_buffs,
      'table_dishes', i.table_dishes,
      'last_shared_meal_day', i.last_shared_meal_day,
      'coop_event', i.coop_event,
      'next_event_at', isla_ms(greatest(i.together_since, i.last_event_at) + interval '4 minutes'),
      'allow_dev_events', i.allow_dev_events),
    'helpers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'helper_type', h.helper_type, 'tier', h.tier, 'banked', h.banked,
        'perk_enabled', h.perk_enabled, 'last_collected_at', isla_ms(h.last_collected_at)))
      from island_helpers h where h.island_id = i.id), '[]'),
    'queue', coalesce((
      select jsonb_agg(jsonb_build_object(
        'station_type', q.station_type, 'station_id', q.station_id, 'recipe_key', q.recipe_key,
        'slot', q.slot, 'completes_at', isla_ms(q.completes_at)))
      from island_crafting_queue q where q.island_id = i.id), '[]'),
    'decor', coalesce((
      select jsonb_agg(jsonb_build_object(
        'item_key', d.item_key, 'category', d.category, 'grid_x', d.grid_x,
        'grid_y', d.grid_y, 'rot', d.rot, 'protected', d.protected,
        'uid', d.uid, 'level', d.level)
        order by d.placed_at, d.id)
      from island_decor d where d.island_id = i.id), '[]'),
    'cabin_decor', coalesce((
      select jsonb_agg(jsonb_build_object(
        'item_key', d.item_key, 'category', d.category, 'grid_x', d.grid_x, 'grid_y', d.grid_y, 'rot', d.rot)
        order by d.placed_at, d.id)
      from island_cabin_decor d where d.island_id = i.id), '[]'),
    'chat', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'sender_id', c.sender_id,
        'sender_name', c.sender_name,
        'message', c.message,
        'is_system', c.is_system,
        'created_at', isla_ms(c.created_at))
        order by c.created_at asc)
      from (
        select * from island_chat_messages
        where island_id = i.id
        order by created_at desc
        limit 60
      ) c), '[]'),
    'profiles', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'display_name', p.display_name, 'avatar_config', p.avatar_config, 'stats', p.stats))
      from player_profiles p where p.id in (i.player1_id, i.player2_id)), '[]')
  )
  from islands i where i.id = p_island
$$;

-- ---------------------------------------------------------------------------
-- Step J RPC: send_chat_message (atomic, sanitized, emoji-free, max 200 chars)
-- ---------------------------------------------------------------------------
create or replace function public.send_chat_message(
  p_message text, p_is_system boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_name text;
  v_clean text;
  v_row island_chat_messages;
begin
  -- Strip control characters and trim to 200 chars
  v_clean := left(btrim(regexp_replace(coalesce(p_message, ''), '[[:cntrl:]]+', ' ', 'g')), 200);
  if v_clean = '' then
    raise exception 'NOT_ALLOWED';
  end if;
  if coalesce(p_is_system, false) then
    v_name := 'Island';
  else
    select coalesce(nullif(btrim(display_name), ''), 'Islander') into v_name
      from player_profiles where id = auth.uid();
  end if;
  insert into island_chat_messages (island_id, sender_id, sender_name, message, is_system)
    values (v_island.id, auth.uid(), left(coalesce(v_name, 'Islander'), 40), v_clean, coalesce(p_is_system, false))
    returning * into v_row;
  return jsonb_build_object(
    'id', v_row.id,
    'sender_id', v_row.sender_id,
    'sender_name', v_row.sender_name,
    'message', v_row.message,
    'is_system', v_row.is_system,
    'created_at', isla_ms(v_row.created_at)
  );
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function public.isla_state(uuid) from public, anon, authenticated;
revoke execute on function public.send_chat_message(text, boolean) from public, anon;
grant execute on function public.send_chat_message(text, boolean) to authenticated;
