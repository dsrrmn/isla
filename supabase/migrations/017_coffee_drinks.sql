-- Isla: Coffee Maker expansion (Fresh Island Coffee, Americano, Caramel Macchiato)
-- Tracks coffee_ready_drink so the Together Mode partner bonus cup remembers its exact drink.
-- Run AFTER 001_init.sql through 016_chicken_recipes.sql. Safe to run again.
-- Strictly zero emojis, zero mangoes.

alter table public.islands
  add column if not exists coffee_ready_drink text;

-- Update isla_state to expose coffee_ready_drink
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
      'extra_helper_since', i.extra_helper_since,
      'extra_helper_banked', i.extra_helper_banked,
      'helper_perks', i.helper_perks,
      'livestock_caps', i.livestock_caps,
      'coffee_ready', i.coffee_ready,
      'coffee_ready_drink', i.coffee_ready_drink,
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
        'uid', d.uid, 'level', d.level, 'auto_recipe_key', d.auto_recipe_key,
        'assigned_crop', d.assigned_crop)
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

drop function if exists public.brew_or_claim_coffee(text);
create or replace function public.brew_or_claim_coffee(p_op text, p_drink text default 'fresh_coffee') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_now bigint := isla_ms(now());
  v_drink text;
  v_cost jsonb;
  v_dur bigint;
  v_buffs jsonb;
  v_ready boolean := v_island.coffee_ready;
  v_ready_drink text := v_island.coffee_ready_drink;
begin
  if p_op = 'brew' then
    v_drink := coalesce(p_drink, 'fresh_coffee');
    if v_drink = 'fresh_coffee' then
      v_cost := '{"coconuts":2,"milk":1}'::jsonb;
      v_dur := 15 * 60000;
    elsif v_drink = 'americano' then
      v_cost := '{"coconuts":2,"charcoal":1}'::jsonb;
      v_dur := 15 * 60000;
    elsif v_drink = 'caramel_macchiato' then
      v_cost := '{"coconuts":2,"milk":1,"coconutSyrup":1}'::jsonb;
      v_dur := 20 * 60000;
    else
      raise exception 'NOT_ALLOWED';
    end if;
    perform isla_pay(v_island.id, v_cost);
    if isla_together(v_island.id) then
      v_ready := true;
      v_ready_drink := v_drink;
    end if;
  elsif p_op = 'claim' then
    if not v_island.coffee_ready then raise exception 'NOT_ALLOWED'; end if;
    v_drink := coalesce(v_island.coffee_ready_drink, 'fresh_coffee');
    v_dur := case when v_drink = 'caramel_macchiato' then 20 * 60000 else 15 * 60000 end;
    v_ready := false;
    v_ready_drink := null;
  else
    raise exception 'NOT_ALLOWED';
  end if;

  select coalesce(jsonb_agg(b), '[]'::jsonb) into v_buffs
  from jsonb_array_elements(coalesce(v_island.food_buffs, '[]'::jsonb)) b
  where (b->>'endsAt')::bigint > v_now and b->>'dishId' <> v_drink;
  v_buffs := v_buffs || jsonb_build_array(jsonb_build_object(
    'dishId', v_drink, 'star', false, 'shared', (p_op = 'claim'), 'endsAt', v_now + v_dur
  ));
  if jsonb_array_length(v_buffs) > 2 then
    v_buffs := jsonb_build_array(v_buffs->(jsonb_array_length(v_buffs)-2), v_buffs->(jsonb_array_length(v_buffs)-1));
  end if;

  update islands set
    food_buffs = v_buffs,
    coffee_ready = v_ready,
    coffee_ready_drink = v_ready_drink,
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

revoke execute on function public.isla_state(uuid) from public, anon, authenticated;
revoke execute on function public.brew_or_claim_coffee(text, text) from public, anon;
grant execute on function public.brew_or_claim_coffee(text, text) to authenticated;
