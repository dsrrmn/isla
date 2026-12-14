import { getAtlas } from '../../assets/atlas.ts'
import {
  CHEST_HOURS,
  HELPER_IDS,
  HELPERS,
  MAX_HELPER_LEVEL,
} from '../../game/config/economy.ts'
import { canAfford, chestLoot, helperRate } from '../../game/state/rules.ts'
import { dispatch, useIslaStore } from '../../game/state/useIslaStore.ts'
import { CostList, PixelButton, useNow } from './ui.tsx'

export function HelpersTab() {
  const save = useIslaStore()
  const now = useNow(1000)
  const { helpers } = getAtlas()
  const loot = chestLoot(save, now)
  const art = { timber: helpers.timber_spirit_0, crab: helpers.crab_miner_0 }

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
        return (
          <div key={id} className="mb-2 flex items-center gap-2" data-helper={id}>
            <img className="pixelated" src={art[id].url} width={32} height={32} alt="" />
            <div className="min-w-0 flex-1">
              <div className="font-bold">
                {def.name} {level ? `Lv.${level}` : ''}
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
        )
      })}
    </>
  )
}
