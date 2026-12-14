import { useState, useSyncExternalStore } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import * as sfx from '../../audio/sfx.ts'
import {
  CABIN_COST,
  CABIN_ITEM_IDS,
  CABIN_ITEMS,
  CHEST_HOURS,
  CROPS,
  ITEM_IDS,
  ITEMS,
  LIGHTHOUSE_STAGES,
  needsBlueprint,
  type CabinItem,
  type CropKind,
  type ItemId,
} from '../../game/config/economy.ts'
import { canAfford, cozyScore, isUnlocked, siteTiles } from '../../game/state/rules.ts'
import { getScene, subscribeScene } from '../../game/state/scene.ts'
import { dispatch, useIslaStore } from '../../game/state/useIslaStore.ts'
import { cabinIcon, CostList, itemIcon, PixelButton, type BuildMode } from './ui.tsx'

const SECTIONS = ['Landmarks', 'Stations', 'Decor', 'Garden'] as const
const ROOMS = { 'Cabin Furniture': 'furniture', Appliances: 'appliance' } as const

function CabinEntry({ mode, onMode }: { mode: BuildMode; onMode: (mode: BuildMode) => void }) {
  const save = useIslaStore()
  return (
    <div className="my-2 flex items-center gap-2" data-item="island_cabin">
      <img className="pixelated" src={getAtlas().landmarks.island_cabin.url} width={64} height={64} alt="" />
      <div className="min-w-0 flex-1">
        <div className="font-bold">Island Cabin</div>
        {save.cabin ? (
          <div>Built. Tap it to walk inside; move it under Stations.</div>
        ) : (
          <>
            <div>A home for two, on any open 2x2 spot.</div>
            <CostList cost={CABIN_COST} have={save.inventory} />
          </>
        )}
      </div>
      {!save.cabin && (
        <PixelButton
          active={mode?.type === 'cabin'}
          disabled={!canAfford(save.inventory, CABIN_COST)}
          onClick={() => onMode({ type: 'cabin' })}
        >
          Build
        </PixelButton>
      )}
    </div>
  )
}

/** The indoor catalog; only offered while standing inside. */
function Furnishings({
  group,
  mode,
  onMode,
}: {
  group: CabinItem['group']
  mode: BuildMode
  onMode: (mode: BuildMode) => void
}) {
  const { inventory } = useIslaStore()
  return (
    <>
      <div className="my-2 flex flex-wrap items-center gap-2">
        <PixelButton active={mode?.type === 'editIndoor'} onClick={() => onMode({ type: 'editIndoor' })}>
          Edit room
        </PixelButton>
        <span>Move or pick up what you placed.</span>
      </div>
      {CABIN_ITEM_IDS.filter((id) => CABIN_ITEMS[id].group === group).map((id) => {
        const { name, cost, cozy, layer } = CABIN_ITEMS[id]
        return (
          <div key={id} className="mb-2 flex items-center gap-2" data-item={id}>
            <img className="pixelated size-8 object-contain" src={cabinIcon(id)} alt="" />
            <div className="min-w-0 flex-1">
              <div className="font-bold">{name}</div>
              {layer !== 'floor' && <div>{layer === 'wall' ? 'Hangs on the back wall' : 'Goes under furniture'}</div>}
              <div className="flex flex-wrap items-center gap-x-2">
                <CostList cost={cost} have={inventory} />
                <span>Cozy +{cozy}</span>
              </div>
            </div>
            <PixelButton
              active={mode?.type === 'placeIndoor' && mode.item === id}
              disabled={!canAfford(inventory, cost)}
              onClick={() => onMode({ type: 'placeIndoor', item: id })}
            >
              Place
            </PixelButton>
          </div>
        )
      })}
    </>
  )
}

function Landmarks() {
  const save = useIslaStore()
  const { landmarks } = getAtlas()
  const art = [landmarks.lighthouse_1, landmarks.lighthouse_2, landmarks.lighthouse_3]
  const plots = new Set(save.plots)
  const ready = siteTiles.every((t) => isUnlocked(plots, t.x, t.y))

  return (
    <>
      <p className="my-2">
        Coastal Lighthouse. The chest holds {CHEST_HOURS[save.lighthouse]}h of loot.
        {!ready && ' Buy the Lighthouse Point plot on the east coast first.'}
      </p>
      {LIGHTHOUSE_STAGES.map((stage, i) => {
        const built = i < save.lighthouse
        const next = i === save.lighthouse
        return (
          <div key={stage.name} className="mb-2 flex items-center gap-2" data-stage={i + 1}>
            <img className="pixelated" src={art[i].url} width={64} height={64} alt="" />
            <div className="min-w-0 flex-1">
              <div className="font-bold">
                {i + 1}. {stage.name}
              </div>
              <div>Chest cap {CHEST_HOURS[i + 1]}h</div>
              {!built && <CostList cost={stage.cost} have={next ? save.inventory : undefined} />}
            </div>
            {built ? (
              <span className="font-bold">Built</span>
            ) : (
              <PixelButton
                disabled={!next || !ready || !canAfford(save.inventory, stage.cost)}
                onClick={async () => {
                  if (await dispatch({ type: 'buildLighthouse' })) sfx.sfxUnlockFog()
                }}
              >
                Build
              </PixelButton>
            )}
          </div>
        )
      })}
    </>
  )
}

function Items({
  group,
  mode,
  onMode,
}: {
  group: 'station' | 'decor'
  mode: BuildMode
  onMode: (mode: BuildMode) => void
}) {
  const save = useIslaStore()
  const station = (id: ItemId) => save.placedStructures.find((p) => p.id === id)!

  return (
    <>
      <div className="my-2 flex flex-wrap items-center gap-2">
        <PixelButton active={mode?.type === 'edit'} onClick={() => onMode({ type: 'edit' })}>
          Edit layout
        </PixelButton>
        <span>Move or pick up what you placed.</span>
      </div>
      {group === 'station' && save.cabin && (
        <div className="mb-2 flex items-center gap-2" data-item="island_cabin">
          <img className="pixelated" src={getAtlas().landmarks.island_cabin.url} width={32} height={32} alt="" />
          <div className="min-w-0 flex-1 font-bold">Island Cabin</div>
          <PixelButton active={mode?.type === 'cabin'} onClick={() => onMode({ type: 'cabin' })}>
            Move
          </PixelButton>
        </div>
      )}
      {ITEM_IDS.filter((id) => ITEMS[id].group === group).map((id) => {
        const { name, cost, cozy, unique } = ITEMS[id]
        const locked = needsBlueprint(id) && !save.unlockedBlueprints.includes(id)
        return (
          <div key={id} className="mb-2 flex items-center gap-2" data-item={id}>
            <img className="pixelated" src={itemIcon(id)} width={32} height={32} alt="" />
            <div className="min-w-0 flex-1">
              <div className="font-bold">{name}</div>
              {locked ? (
                <div>Blueprint not found yet</div>
              ) : unique ? (
                <div>On the island</div>
              ) : (
                <div className="flex flex-wrap items-center gap-x-2">
                  <CostList cost={cost} have={save.inventory} />
                  <span>Cozy +{cozy}</span>
                </div>
              )}
            </div>
            <PixelButton
              active={mode?.type === 'place' && mode.item === id}
              disabled={locked || (!unique && !canAfford(save.inventory, cost))}
              onClick={() => {
                if (!unique) return onMode({ type: 'place', item: id })
                const { x, y, rot } = station(id)
                onMode({ type: 'move', from: { x, y }, rot })
              }}
            >
              {unique ? 'Move' : 'Place'}
            </PixelButton>
          </div>
        )
      })}
    </>
  )
}

/** Replanting. Seeds come from felled trees, Fish Fry from a fished-out spot. */
function Garden({ mode, onMode }: { mode: BuildMode; onMode: (mode: BuildMode) => void }) {
  const { inventory } = useIslaStore()
  const { uiIcons } = getAtlas()
  return (
    <>
      {(Object.keys(CROPS) as CropKind[]).map((kind) => {
        const { name, item, seconds } = CROPS[kind]
        return (
          <div key={kind} className="my-2 flex items-center gap-2" data-item={item}>
            <img
              className="pixelated"
              src={uiIcons[item === 'sapling' ? 'icon_sapling' : 'icon_bamboo_shoot'].url}
              width={32}
              height={32}
              alt=""
            />
            <div className="min-w-0 flex-1">
              <div className="font-bold">{name}</div>
              <div>
                You have {inventory[item]}. Grows in {seconds / 60} min.
              </div>
            </div>
            <PixelButton
              active={mode?.type === 'plant' && mode.kind === kind}
              disabled={!inventory[item]}
              onClick={() => onMode({ type: 'plant', kind })}
            >
              Plant
            </PixelButton>
          </div>
        )
      })}
      <div className="my-2 flex items-center gap-2" data-item="fishFry">
        <img className="pixelated" src={uiIcons.fish_fry.url} width={32} height={32} alt="" />
        <div className="min-w-0 flex-1">
          <div className="font-bold">Fish Fry: {inventory.fishFry}</div>
          <div>Tap a fished-out pool to restock it.</div>
        </div>
      </div>
    </>
  )
}

export function BuildTab({
  mode,
  onMode,
}: {
  mode: BuildMode
  onMode: (mode: BuildMode) => void
}) {
  const [section, setSection] = useState<(typeof SECTIONS)[number]>('Landmarks')
  const save = useIslaStore()
  const inside = useSyncExternalStore(subscribeScene, getScene) === 'cabin'
  const [room, setRoom] = useState<keyof typeof ROOMS>('Cabin Furniture')
  const names = inside ? (Object.keys(ROOMS) as (keyof typeof ROOMS)[]) : [...SECTIONS]
  const current = inside ? room : section

  return (
    <>
      <p className="mt-0 mb-1.5" data-cozy>
        Cozy Score: {cozyScore(save)}
      </p>
      <div className="flex flex-wrap gap-1" role="tablist">
        {names.map((name) => (
          <PixelButton
            key={name}
            role="tab"
            aria-selected={current === name}
            active={current === name}
            onClick={() => {
              if (name in ROOMS) setRoom(name as keyof typeof ROOMS)
              else setSection(name as (typeof SECTIONS)[number])
              onMode(null)
            }}
          >
            {name}
          </PixelButton>
        ))}
      </div>
      {inside ? (
        <Furnishings group={ROOMS[room]} mode={mode} onMode={onMode} />
      ) : section === 'Landmarks' ? (
        <>
          <CabinEntry mode={mode} onMode={onMode} />
          <Landmarks />
        </>
      ) : section === 'Garden' ? (
        <Garden mode={mode} onMode={onMode} />
      ) : (
        <Items group={section === 'Stations' ? 'station' : 'decor'} mode={mode} onMode={onMode} />
      )}
    </>
  )
}
