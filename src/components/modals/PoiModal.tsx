/** Opened on arrival at a repairable structure, or when a cache holds a blueprint. */
import * as sfx from '../../audio/sfx.ts'
import { ITEMS, STRUCTURES, type ItemId } from '../../game/config/economy.ts'
import { plotName, plotOf, poiById, POIS } from '../../game/config/mapLayout.ts'
import type { createEngine } from '../../game/engine/canvasRenderer.ts'
import { canAfford, isStructure } from '../../game/state/rules.ts'
import { dispatch, getIslaState, useIslaStore } from '../../game/state/useIslaStore.ts'
import { CostList, itemIcon, Modal, PixelButton } from '../hud/ui.tsx'

export function RepairModal({
  id,
  engine,
  onClose,
}: {
  id: string
  engine: () => ReturnType<typeof createEngine> | null
  onClose: () => void
}) {
  const save = useIslaStore()
  const poi = poiById(id)!
  if (!isStructure(poi)) return null
  const { name, description, perk, cost } = STRUCTURES[poi.kind]
  const repaired = save.repairedPois.includes(id)
  const others = POIS.filter((p) => p.kind === 'waystone' && p.id !== id && save.repairedPois.includes(p.id))

  async function repair(): Promise<void> {
    const before = new Set(getIslaState().plots)
    if (!(await dispatch({ type: 'repairPoi', id }))) return
    engine()?.celebrate(poi)
    if (poi.kind === 'watchtower') {
      engine()?.cascade(getIslaState().plots.filter((plot) => !before.has(plot)))
      sfx.sfxUnlockFog()
      onClose()
    } else sfx.sfxCoin()
  }

  return (
    <Modal title={name} onClose={onClose}>
      <p className="mt-0 mb-2">{repaired ? 'Repaired.' : description}</p>
      <p className="mt-0 mb-2 font-bold">{perk}</p>
      {!repaired && (
        <p className="mt-0 mb-2">
          <CostList cost={cost} have={save.inventory} />
        </p>
      )}
      {repaired && poi.kind === 'waystone' && (
        <div className="mb-2 flex flex-col gap-1">
          {others.length === 0 && <span>Repair another waystone to travel.</span>}
          {others.map((other) => (
            <PixelButton
              key={other.id}
              data-travel={other.id}
              onClick={() => {
                engine()?.travel(other.id)
                onClose()
              }}
            >
              Travel to {plotName(plotOf(other.x, other.y))}
            </PixelButton>
          ))}
        </div>
      )}
      <div className="flex justify-end gap-1.5">
        {!repaired && (
          <PixelButton
            data-repair
            active={canAfford(save.inventory, cost)}
            disabled={!canAfford(save.inventory, cost)}
            onClick={() => void repair()}
          >
            Repair
          </PixelButton>
        )}
        <PixelButton onClick={onClose}>Close</PixelButton>
      </div>
    </Modal>
  )
}

export function BlueprintModal({ item, onClose }: { item: ItemId; onClose: () => void }) {
  return (
    <Modal title="Blueprint found" onClose={onClose}>
      <div className="mb-2 flex items-center gap-2">
        <img className="pixelated" src={itemIcon(item)} width={48} height={48} alt="" />
        <span>{ITEMS[item].name} can now be placed from Build, Decor.</span>
      </div>
      <div className="flex justify-end">
        <PixelButton onClick={onClose}>Close</PixelButton>
      </div>
    </Modal>
  )
}
