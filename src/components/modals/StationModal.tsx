/** Opened on arrival at a station: the sawmill and kiln queues, or the workbench tools. */
import { getAtlas } from '../../assets/atlas.ts'
import * as sfx from '../../audio/sfx.ts'
import {
  ITEMS,
  RECIPE_IDS,
  RECIPES,
  RESOURCES,
  TOOL_STATS,
  TOOLS,
  type RecipeId,
  type Resource,
  type StationId,
  type ToolId,
} from '../../game/config/economy.ts'
import { FARM_RECIPES, type FarmRecipeId } from '../../game/config/farming.ts'
import { canAfford, craftSeconds } from '../../game/state/rules.ts'
import { dispatch, useIslaStore } from '../../game/state/useIslaStore.ts'
import { CostList, Modal, PixelButton, useNow } from '../hud/ui.tsx'

function Queue({ recipe }: { recipe: RecipeId }) {
  const save = useIslaStore()
  const queue = save.jobs[recipe]
  const now = useNow(250, queue.some(Boolean))
  const { input, output } = RECIPES[recipe]
  const seconds = craftSeconds(recipe, save.repairedPois)

  return (
    <>
      {queue.map((endsAt, slot) => {
        if (endsAt === null) {
          return (
            <div key={slot} className="frame frame-slot mb-1.5 flex min-h-11 items-center px-1 text-foam" data-slot="">
              Empty slot
            </div>
          )
        }
        const left = Math.max(0, endsAt - now)
        const total = seconds * (save.shared?.together ? 500 : 1000)
        const progress = Math.max(0, 1 - left / total)
        return (
          <div key={slot} className="mb-1.5 flex min-h-11 items-center gap-2" data-slot={recipe}>
            <CostList cost={output} />
            <div
              className="h-4 min-w-0 flex-1 border-2 border-ink bg-mist"
              role="progressbar"
              aria-valuenow={Math.round(progress * 100)}
            >
              <div className="h-full bg-lagoon" style={{ width: `${progress * 100}%` }} />
            </div>
            <PixelButton
              active={left === 0}
              disabled={left > 0}
              onClick={async () => {
                if (await dispatch({ type: 'claimCraft', recipe, slot })) sfx.sfxCoin()
              }}
            >
              {left ? `${Math.ceil(left / 1000)}s` : 'Claim'}
            </PixelButton>
          </div>
        )
      })}
      <PixelButton
        data-recipe={recipe}
        disabled={!queue.includes(null) || !canAfford(save.inventory, input)}
        onClick={() => void dispatch({ type: 'startCraft', recipe })}
      >
        <CostList cost={input} have={save.inventory} />
        {' to '}
        <CostList cost={output} />
      </PixelButton>
    </>
  )
}

function Tools() {
  const save = useIslaStore()
  const { uiIcons } = getAtlas()

  return (
    <>
      {(Object.keys(TOOLS) as ToolId[]).map((id) => {
        const { name, icon, costs } = TOOLS[id]
        const level = save.tools[id]
        const stats = TOOL_STATS[level - 1]
        const cost = costs[level - 1]
        return (
          <div key={id} className="mb-2 flex items-center gap-2" data-tool={id}>
            <img className="pixelated" src={uiIcons[icon].url} width={32} height={32} alt="" />
            <div className="min-w-0 flex-1">
              <div className="font-bold">
                {name} Lv.{level}
              </div>
              <div>
                {stats.damage} damage, {stats.yield}x drops
              </div>
              {cost && <CostList cost={cost} have={save.inventory} />}
            </div>
            <PixelButton
              disabled={!cost || !canAfford(save.inventory, cost)}
              onClick={() => void dispatch({ type: 'upgradeTool', tool: id })}
            >
              {cost ? 'Upgrade' : 'Max'}
            </PixelButton>
          </div>
        )
      })}
    </>
  )
}

/** Farm tools and seed making, also at the workbench. */
function FarmGoods() {
  const save = useIslaStore()
  const { uiIcons } = getAtlas()

  return (
    <>
      <h3 className="mt-0 mb-1.5 text-xs">Farming</h3>
      {(Object.keys(FARM_RECIPES) as FarmRecipeId[]).map((id) => {
        const { name, cost, output, once } = FARM_RECIPES[id]
        const icon = RESOURCES.find((r) => r.key in output)!.icon
        const owned = once && Object.keys(output).some((key) => save.inventory[key as Resource] > 0)
        return (
          <div key={id} className="mb-2 flex items-center gap-2" data-recipe={id}>
            <img className="pixelated" src={uiIcons[icon].url} width={32} height={32} alt="" />
            <div className="min-w-0 flex-1">
              <div className="font-bold">{name}</div>
              {!owned && <CostList cost={cost} have={save.inventory} />}
            </div>
            <PixelButton
              disabled={owned || !canAfford(save.inventory, cost)}
              onClick={() => void dispatch({ type: 'farmCraft', id })}
            >
              {owned ? 'Owned' : 'Craft'}
            </PixelButton>
          </div>
        )
      })}
    </>
  )
}

export function StationModal({ station, onClose }: { station: StationId; onClose: () => void }) {
  const recipe = RECIPE_IDS.find((id) => RECIPES[id].station === station)
  return (
    <Modal title={ITEMS[station].name} onClose={onClose}>
      {recipe ? (
        <Queue recipe={recipe} />
      ) : (
        <>
          <Tools />
          <FarmGoods />
        </>
      )}
      <div className="mt-2 flex justify-end">
        <PixelButton onClick={onClose}>Close</PixelButton>
      </div>
    </Modal>
  )
}
