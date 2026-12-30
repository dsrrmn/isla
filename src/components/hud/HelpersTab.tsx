import { getAtlas } from '../../assets/atlas.ts'
import {
  CHEST_HOURS,
  HELPER_IDS,
  HELPERS,
  MAX_HELPER_LEVEL,
} from '../../game/config/economy.ts'
import {
  EXTRA_HELPER_IDS,
  EXTRA_HELPER_MAX_LEVEL,
  EXTRA_HELPERS,
  type HelperPerkKey,
} from '../../game/config/extraHelpers.ts'
import { defaultHelperPerks } from '../../game/state/cooking.ts'
import { canAfford, chestLoot, helperRate } from '../../game/state/rules.ts'
import { dispatch, useIslaStore } from '../../game/state/useIslaStore.ts'
import { CostList, PixelButton, useNow } from './ui.tsx'

export function HelpersTab() {
  const save = useIslaStore()
  const now = useNow(1000)
  const { helpers } = getAtlas()
  const loot = chestLoot(save, now)
  const perks = { ...defaultHelperPerks(), ...(save.helperPerks ?? {}) }
  const art = {
    timber: helpers.timber_spirit_0,
    crab: helpers.crab_miner_0,
    capybara: helpers.capybara_0,
    fisher_cat: helpers.fisher_cat_0,
    tinker_raccoon: helpers.tinker_raccoon_0,
    sprout_frog: helpers.sprout_frog_0,
    butcher_bear: helpers.butcher_bear_0,
  }
  const corePerk: Record<'timber' | 'crab', { key: HelperPerkKey; label: string; statusOn: string; statusOff: string }> = {
    timber: {
      key: 'timberReplant',
      label: 'Auto-replant Saplings/Shoots',
      statusOn: 'Replanting Trees',
      statusOff: 'Gathering Wood',
    },
    crab: {
      key: 'crabBoost',
      label: '+15% Quarry/Kiln speed (4 tiles)',
      statusOn: 'Boosting Kiln & Quarry',
      statusOff: 'Mining Stone',
    },
  }

  return (
    <>
      <p className="mt-0 mb-2" data-chest-summary>
        Harvest Chest ({CHEST_HOURS[save.lighthouse]}h cap):{' '}
        {Object.keys(loot).length ? <CostList cost={loot} /> : 'empty'}. Tap the chest to walk over and collect.
        {save.shared?.together && ' Together: helpers earn double.'}
      </p>

      {HELPER_IDS.map((id) => {
        const def = HELPERS[id]
        const { level } = save.helpers[id]
        const maxed = level >= MAX_HELPER_LEVEL
        const cost = level ? def.upgrade(level) : def.hire
        const p = corePerk[id]
        const on = perks[p.key]
        return (
          <div key={id} className="mb-2 border-b-2 border-bark/20 pb-2" data-helper={id}>
            <div className="flex items-center gap-2">
              <img className="pixelated shrink-0" src={art[id].url} width={32} height={32} alt="" />
              <div className="min-w-0 flex-1">
                <div className="font-bold">
                  {def.name} {level ? `Lv.${level}` : ''}
                </div>
                <div className="opacity-85">
                  {level ? (on ? p.statusOn : p.statusOff) : 'Not hired'}
                </div>
                <div>
                  {level
                    ? `${helperRate(level, id)}/hr ${def.resource}`
                    : `${helperRate(1, id)}/hr ${def.resource} when hired`}
                  {level > 0 && !maxed && `, next ${helperRate(level + 1, id)}/hr`}
                </div>
                {!maxed && <CostList cost={cost} have={save.inventory} />}
              </div>
              <PixelButton
                disabled={maxed || !canAfford(save.inventory, cost)}
                onClick={() => void dispatch({ type: level ? 'upgradeHelper' : 'hire', id })}
              >
                {maxed ? 'Max' : level ? 'Upgrade' : 'Hire'}
              </PixelButton>
            </div>
            {level > 0 && (
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="opacity-85">{p.label}</span>
                <PixelButton
                  active={on}
                  onClick={() => void dispatch({ type: 'setHelperPerk', key: p.key, on: !on })}
                >
                  {on ? 'ON' : 'OFF'}
                </PixelButton>
              </div>
            )}
          </div>
        )
      })}

      {EXTRA_HELPER_IDS.map((id) => {
        const def = EXTRA_HELPERS[id]
        const level = save.extraHelpers?.[id] ?? 0
        const maxed = level >= EXTRA_HELPER_MAX_LEVEL
        const cost = level ? def.upgrade(level) : def.hire
        const perkKey: HelperPerkKey =
          id === 'capybara'
            ? 'capybaraTend'
            : id === 'fisher_cat'
              ? 'fisherCast'
              : id === 'sprout_frog'
                ? 'frogPlant'
                : id === 'butcher_bear'
                  ? 'butcherCull'
                  : 'tinkerAuto'
        const on = perks[perkKey]
        const rateSuffix =
          id === 'tinker_raccoon'
            ? '% craft speed'
            : id === 'sprout_frog'
              ? ' tiles/hr'
              : id === 'butcher_bear'
                ? '% bonus drop'
                : '/hr'
        return (
          <div key={id} className="mb-2 border-b-2 border-bark/20 pb-2" data-helper={id}>
            <div className="flex items-center gap-2">
              <img className="pixelated shrink-0" src={art[id].url} width={32} height={32} alt="" />
              <div className="min-w-0 flex-1">
                <div className="font-bold">
                  {def.name} {level ? `Lv.${level}` : ''}
                </div>
                <div className="opacity-85">{level ? def.statusIdle : def.role}</div>
                <div>
                  {level
                    ? `${id === 'tinker_raccoon' ? '+' : ''}${def.rates[level - 1]}${rateSuffix}`
                    : `${id === 'tinker_raccoon' ? '+' : ''}${def.rates[0]}${rateSuffix} when hired`}
                  {level > 0 && !maxed && `, next ${id === 'tinker_raccoon' ? '+' : ''}${def.rates[level]}${rateSuffix}`}
                </div>
                {!maxed && <CostList cost={cost} have={save.inventory} />}
              </div>
              <PixelButton
                disabled={maxed || !canAfford(save.inventory, cost)}
                onClick={() => void dispatch({ type: 'hireOrUpgradeExtra', id, fromLevel: level })}
              >
                {maxed ? 'Max' : level ? 'Upgrade' : 'Hire'}
              </PixelButton>
            </div>
            {level > 0 && (
              <div className="mt-1 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="opacity-85">
                    {id === 'sprout_frog'
                      ? 'Auto-Plant (Crop Signs)'
                      : id === 'butcher_bear'
                        ? 'Auto-Cull surplus adults'
                        : def.perkLabel}
                  </span>
                  <PixelButton
                    active={on}
                    onClick={() => void dispatch({ type: 'setHelperPerk', key: perkKey, on: !on })}
                  >
                    {on ? 'ON' : 'OFF'}
                  </PixelButton>
                </div>
                {id === 'sprout_frog' && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="opacity-85">Auto-Water dry soil</span>
                    <PixelButton
                      active={perks.frogWater}
                      onClick={() => void dispatch({ type: 'setHelperPerk', key: 'frogWater', on: !perks.frogWater })}
                    >
                      {perks.frogWater ? 'ON' : 'OFF'}
                    </PixelButton>
                  </div>
                )}
                {id === 'butcher_bear' && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="opacity-85">Protect Named pets</span>
                      <PixelButton
                        active={perks.butcherProtectNamed}
                        onClick={() =>
                          void dispatch({
                            type: 'setHelperPerk',
                            key: 'butcherProtectNamed',
                            on: !perks.butcherProtectNamed,
                          })
                        }
                      >
                        {perks.butcherProtectNamed ? 'ON' : 'OFF'}
                      </PixelButton>
                    </div>
                    <div className="mt-0.5 flex flex-col gap-1 border-t border-bark/20 pt-1">
                      {(['cow', 'chicken', 'pig'] as const).map((sp) => {
                        const caps = save.livestockCaps ?? { cow: 4, chicken: 6, pig: 4 }
                        const label = sp === 'cow' ? 'Keep Cows' : sp === 'chicken' ? 'Keep Chickens' : 'Keep Pigs'
                        const update = (delta: number) => {
                          const next = Math.max(2, Math.min(20, caps[sp] + delta))
                          void dispatch({ type: 'setLivestockCaps', caps: { ...caps, [sp]: next } })
                        }
                        return (
                          <div key={sp} className="flex items-center justify-between gap-2 text-[11px]">
                            <span>{label}</span>
                            <div className="flex items-center gap-1">
                              <PixelButton
                                className="min-h-8 min-w-8 px-1.5 py-0"
                                disabled={caps[sp] <= 2}
                                onClick={() => update(-1)}
                              >
                                -
                              </PixelButton>
                              <strong className="min-w-5 text-center">{caps[sp]}</strong>
                              <PixelButton
                                className="min-h-8 min-w-8 px-1.5 py-0"
                                disabled={caps[sp] >= 20}
                                onClick={() => update(1)}
                              >
                                +
                              </PixelButton>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )
      })}
    </>
  )
}
