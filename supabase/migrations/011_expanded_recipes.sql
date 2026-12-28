-- Isla Step L: Expanded recipe chains for Sawmill, Kiln, Deep Quarry, Composter,
-- Fish Hatchery, and Seed Mill, plus Sell Goods RPC (Shell Coins).
-- Run AFTER 001_init.sql through 010_tinker_and_workstations.sql. Safe to run again.
-- Note: Layered as 011 (repo already has 006..010). Strictly zero emojis, zero mangoes.

-- Mirrors src/game/config/expandedRecipes.ts; `npm test` compares them.
create or replace function public.isla_expanded_recipes_config() returns jsonb
language sql immutable set search_path = public as $fn$
select $expanded$
{
  "recipes": {
    "saw_chips": {"station":"sawmill","input":{"wood":12},"output":{"woodChips":6},"seconds":25},
    "saw_bamboo_slats": {"station":"sawmill","input":{"wood":8},"output":{"bambooSlats":3},"seconds":35},
    "saw_stakes": {"station":"sawmill","input":{"wood":6},"output":{"woodenStakes":4},"seconds":25},
    "saw_crate": {"station":"sawmill","input":{"planks":4,"sturdyRope":2},"output":{"shippingCrate":1},"seconds":60},
    "kiln_charcoal": {"station":"kiln","input":{"wood":8},"output":{"charcoal":4},"seconds":30},
    "kiln_bricks": {"station":"kiln","input":{"clay":6},"output":{"firedBricks":3},"seconds":45},
    "kiln_pot": {"station":"kiln","input":{"clay":4,"stone":2},"output":{"ceramicPot":2},"seconds":45},
    "kiln_cobble": {"station":"kiln","input":{"stone":6,"charcoal":2},"output":{"smoothCobble":2},"seconds":40},
    "quarry_dredge": {"station":"quarry","input":{"planks":3,"sturdyRope":2},"output":{"clay":10,"stone":6},"seconds":75},
    "quarry_iron_vein": {"station":"quarry","input":{"planks":4,"charcoal":4},"output":{"ironOre":8,"stone":4},"seconds":90,"minLevel":2},
    "quarry_basalt_bore": {"station":"quarry","input":{"planks":4,"charcoal":4},"output":{"obsidian":5,"crystal":3},"seconds":150,"minLevel":3},
    "compost_mulch": {"station":"composter","input":{"woodChips":6,"berries":4},"output":{"richMulch":3},"seconds":45},
    "compost_super": {"station":"composter","input":{"compost":2,"charcoal":1},"output":{"superFertilizer":2},"seconds":90},
    "fry_lagoon": {"station":"hatchery","input":{"wheat":3,"berryJam":2},"output":{"lagoonFry":2},"seconds":60},
    "fry_golden": {"station":"hatchery","input":{"wheat":4,"truffle":2,"coconutSyrup":1},"output":{"goldenFry":1},"seconds":150,"minLevel":3},
    "mill_flour": {"station":"seed_mill","input":{"wheat":4},"output":{"flour":3},"seconds":30},
    "mill_animal_feed": {"station":"seed_mill","input":{"wheat":3,"carrot":2,"potato":2},"output":{"animalFeed":5},"seconds":45},
    "mill_wildflowers": {"station":"seed_mill","input":{"berries":4,"wheatSeeds":2},"output":{"wildflowerSeeds":3},"seconds":35}
  },
  "sellable": {
    "shippingCrate": 85,
    "ceramicPot": 45,
    "berryJam": 35,
    "coconutSyrup": 38,
    "pickledCarrots": 30,
    "saltedFish": 42,
    "countryBread": 25,
    "goldenScone": 50,
    "islandHash": 75,
    "berryTart": 90,
    "truffleFlatbread": 110
  }
}
$expanded$::jsonb
$fn$;

-- 13 tells the game that this file has run
alter table public.islands alter column map_version set default 13;
update public.islands set map_version = 13 where map_version = 12;

-- ---------------------------------------------------------------------------
-- Step L RPC: sell_good (atomic Shell Coin sale)
-- ---------------------------------------------------------------------------
create or replace function public.sell_good(p_item text, p_amount int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_island islands := isla_lock_island();
  v_price int := (isla_expanded_recipes_config()->'sellable'->>p_item)::int;
begin
  if v_price is null or p_amount is null or p_amount < 1 then
    raise exception 'NOT_ALLOWED';
  end if;
  perform isla_pay(v_island.id, jsonb_build_object(p_item, p_amount));
  update islands set
    resources = isla_add(resources, jsonb_build_object('shellCoins', v_price * p_amount), 1),
    updated_at = now()
  where id = v_island.id;
  return isla_state(v_island.id);
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on function public.isla_expanded_recipes_config() from public, anon;
revoke execute on function public.sell_good(text, int) from public, anon;
grant execute on function public.sell_good(text, int) to authenticated;
