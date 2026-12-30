/**
 * Standardized Build Tab:
 * Outdoor: Production | Ranch & Farm | Core & Landmarks | Decor (with 16x16 pixel tab icons)
 * Indoor (Cabin): Furniture | Appliances
 * Every build card displays sprite preview, name, 1-line function tag, exact CostList, and owned count.
 */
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
import { ITEM_TAGS } from '../../game/config/stations.ts'
import { buildingMeta, type PlaceableBuildingId } from '../../game/state/production.ts'
import { canAfford, cozyScore, isUnlocked, siteTiles } from '../../game/state/rules.ts'
import { getScene, subscribeScene } from '../../game/state/scene.ts'
import { dispatch, useIslaStore } from '../../game/state/useIslaStore.ts'
import { buildingIcon, cabinIcon, CostList, itemIcon, PixelButton, type BuildMode } from './ui.tsx'

const SECTIONS = [
  { id: 'Production', label: 'Production', icon: 'icon_tab_production' },
  { id: 'Ranch & Farm', label: 'Ranch & Farm', icon: 'icon_tab_ranch' },
  { id: 'Core & Landmarks', label: 'Core & Landmarks', icon: 'icon_tab_landmarks' },
  { id: 'Decor', label: 'Decor', icon: 'icon_tab_decor' },
] as const
type SectionId = (typeof SECTIONS)[number]['id']

const ROOMS = { Furniture: 'furniture', Appliances: 'appliance' } as const

function BuildCard({
  icon,
  name,
  tag,
  cost,
  owned,
  cozy,
  note,
  active,
  disabled,
  actionLabel,
  onAction,
  wide = false,
  dataItem,
}: {
  icon: string
  name: string
  tag: string
  cost?: Parameters<typeof CostList>[0]['cost']
  owned?: number
  cozy?: number
  note?: string
  active?: boolean
  disabled?: boolean
  actionLabel: string
  onAction: () => void
  wide?: boolean
  dataItem?: string
}) {
  const { inventory } = useIslaStore()
  return (
    <div className="my-2 flex items-center gap-2 border-b-2 border-bark/20 pb-2" data-item={dataItem}>
      <img
        className="pixelated shrink-0 object-contain"
        src={icon}
        width={wide ? 48 : 32}
        height={32}
        alt=""
      />
      <div className="min-w-0 flex-1">
        <div className="font-bold">
          {name}
          {owned !== undefined && owned > 0 ? ` (${owned})` : ''}
        </div>
        <div className="opacity-85">{tag}</div>
        {note ? (
          <div className="opacity-80">{note}</div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-2">
            {cost && <CostList cost={cost} have={inventory} />}
            {cozy !== undefined && cozy > 0 && <span>Cozy +{cozy}</span>}
          </div>
        )}
      </div>
      <PixelButton active={active} disabled={disabled} onClick={onAction}>
        {actionLabel}
      </PixelButton>
    </div>
  )
}

function BuildingCard({
  id,
  mode,
  onMode,
}: {
  id: PlaceableBuildingId
  mode: BuildMode
  onMode: (mode: BuildMode) => void
}) {
  const save = useIslaStore()
  const def = buildingMeta(id)
  const starterCount = save.placedStructures.filter((p) => p.id === id).length
  const extraCount = save.productionBuildings.filter((b) => b.id === id).length
  return (
    <BuildCard
      dataItem={id}
      icon={buildingIcon(id)}
      wide={def.w > 1}
      name={def.name}
      tag={ITEM_TAGS[id] ?? def.description}
      cost={def.cost}
      cozy={def.cozy}
      owned={starterCount + extraCount}
      active={mode?.type === 'placeBuilding' && mode.item === id}
      disabled={!canAfford(save.inventory, def.cost)}
      actionLabel="Build"
      onAction={() => onMode({ type: 'placeBuilding', item: id })}
    />
  )
}

function DecorCard({
  id,
  mode,
  onMode,
}: {
  id: ItemId
  mode: BuildMode
  onMode: (mode: BuildMode) => void
}) {
  const save = useIslaStore()
  const item = ITEMS[id]
  const locked = needsBlueprint(id) && !save.unlockedBlueprints.includes(id)
  const owned = save.placedDecor.filter((p) => p.id === id).length
  const uniqueRow = save.placedStructures.find((p) => p.id === id)
  return (
    <BuildCard
      dataItem={id}
      icon={itemIcon(id)}
      name={item.name}
      tag={ITEM_TAGS[id] ?? ''}
      cost={item.unique ? undefined : item.cost}
      cozy={item.cozy}
      owned={item.unique ? undefined : owned}
      note={locked ? 'Blueprint not found yet' : item.unique ? 'On the island (move only)' : undefined}
      active={mode?.type === 'place' && mode.item === id}
      disabled={locked || (!item.unique && !canAfford(save.inventory, item.cost))}
      actionLabel={item.unique ? 'Move' : 'Place'}
      onAction={() => {
        if (!item.unique) return onMode({ type: 'place', item: id })
        if (uniqueRow) onMode({ type: 'move', from: { x: uniqueRow.x, y: uniqueRow.y }, rot: uniqueRow.rot })
      }}
    />
  )
}

function ProductionSection({ mode, onMode }: { mode: BuildMode; onMode: (mode: BuildMode) => void }) {
  const ids: PlaceableBuildingId[] = [
    'sawmill',
    'kiln',
    'deep_quarry',
    'composter',
    'fish_hatchery',
    'seed_mill',
    'bakery',
    'dairy_press',
    'preserves_barrel',
    'brewing_bar',
    'loom',
    'glassblower',
    'foundry',
    'smokehouse',
  ]
  return (
    <>
      <div className="my-2 flex flex-wrap items-center gap-2">
        <PixelButton active={mode?.type === 'edit'} onClick={() => onMode({ type: 'edit' })}>
          Edit layout
        </PixelButton>
        <span>Move, pick up, or build extra stations.</span>
      </div>
      {ids.map((id) => (
        <BuildingCard key={id} id={id} mode={mode} onMode={onMode} />
      ))}
    </>
  )
}

function RanchSection({ mode, onMode }: { mode: BuildMode; onMode: (mode: BuildMode) => void }) {
  const { inventory } = useIslaStore()
  const { uiIcons } = getAtlas()
  return (
    <>
      <BuildingCard id="animal_barn" mode={mode} onMode={onMode} />
      <BuildingCard id="chicken_coop" mode={mode} onMode={onMode} />
      <DecorCard id="stone_well" mode={mode} onMode={onMode} />
      <DecorCard id="crop_sign" mode={mode} onMode={onMode} />
      <DecorCard id="wooden_fence" mode={mode} onMode={onMode} />
      <DecorCard id="fence_gate" mode={mode} onMode={onMode} />
      <h3 className="mt-2 mb-1 text-xs">Garden & Replanting</h3>
      {(Object.keys(CROPS) as CropKind[]).map((kind) => {
        const { name, item, seconds } = CROPS[kind]
        return (
          <BuildCard
            key={kind}
            dataItem={item}
            icon={uiIcons[item === 'sapling' ? 'icon_sapling' : 'icon_bamboo_shoot'].url}
            name={name}
            tag={`Grows in ${seconds / 60} min (tap to uproot)`}
            owned={inventory[item]}
            active={mode?.type === 'plant' && mode.kind === kind}
            disabled={!inventory[item]}
            actionLabel="Plant"
            onAction={() => onMode({ type: 'plant', kind })}
          />
        )
      })}
      <div className="my-2 flex items-center gap-2" data-item="fishFry">
        <img className="pixelated" src={uiIcons.fish_fry.url} width={32} height={32} alt="" />
        <div className="min-w-0 flex-1">
          <div className="font-bold">Fish Fry: {inventory.fishFry}</div>
          <div className="opacity-85">Tap a depleted pool to restock it.</div>
        </div>
      </div>
    </>
  )
}

function CoreLandmarksSection({ mode, onMode }: { mode: BuildMode; onMode: (mode: BuildMode) => void }) {
  const save = useIslaStore()
  const { landmarks } = getAtlas()
  const art = [landmarks.lighthouse_1, landmarks.lighthouse_2, landmarks.lighthouse_3]
  const plots = new Set(save.plots)
  const ready = siteTiles.every((t) => isUnlocked(plots, t.x, t.y))

  return (
    <>
      <BuildCard
        dataItem="island_cabin"
        icon={landmarks.island_cabin.url}
        wide
        name="Island Cabin"
        tag={ITEM_TAGS.island_cabin}
        cost={save.cabin ? undefined : CABIN_COST}
        note={save.cabin ? 'Built. Tap door to enter.' : undefined}
        active={mode?.type === 'cabin'}
        disabled={!save.cabin && !canAfford(save.inventory, CABIN_COST)}
        actionLabel={save.cabin ? 'Move' : 'Build'}
        onAction={() => onMode({ type: 'cabin' })}
      />
      <p className="my-1.5">
        Coastal Lighthouse. Chest cap: {CHEST_HOURS[save.lighthouse]}h.
        {!ready && ' Buy Lighthouse Point on the east coast first.'}
      </p>
      {LIGHTHOUSE_STAGES.map((stage, i) => {
        const built = i < save.lighthouse
        const next = i === save.lighthouse
        return (
          <BuildCard
            key={stage.name}
            icon={art[i].url}
            wide
            name={`${i + 1}. ${stage.name}`}
            tag={`Chest cap ${CHEST_HOURS[i + 1]}h`}
            cost={built ? undefined : stage.cost}
            note={built ? 'Built' : undefined}
            disabled={built || !next || !ready || !canAfford(save.inventory, stage.cost)}
            actionLabel={built ? 'Done' : 'Build'}
            onAction={async () => {
              if (await dispatch({ type: 'buildLighthouse' })) sfx.sfxUnlockFog()
            }}
          />
        )
      })}
      <h3 className="mt-2 mb-1 text-xs">Core Fixtures</h3>
      <DecorCard id="workbench" mode={mode} onMode={onMode} />
      <DecorCard id="signboard" mode={mode} onMode={onMode} />
      <DecorCard id="harvest_chest" mode={mode} onMode={onMode} />
    </>
  )
}

function DecorSection({ mode, onMode }: { mode: BuildMode; onMode: (mode: BuildMode) => void }) {
  const order: ItemId[] = [
    'wood_path',
    'stone_path',
    'lantern',
    'flower_bed',
    'wood_bench',
    'campfire',
    'woven_rug',
    ...ITEM_IDS.filter((id) => needsBlueprint(id)),
  ]
  return (
    <>
      <div className="my-2 flex flex-wrap items-center gap-2">
        <PixelButton active={mode?.type === 'edit'} onClick={() => onMode({ type: 'edit' })}>
          Edit layout
        </PixelButton>
        <span>Move, rotate, or refund placed decor.</span>
      </div>
      {order.map((id) => (
        <DecorCard key={id} id={id} mode={mode} onMode={onMode} />
      ))}
    </>
  )
}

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
        const tag =
          layer === 'wall'
            ? 'Hangs on the north wall'
            : layer === 'rug'
              ? 'Lies under furniture'
              : 'Indoor room item'
        return (
          <BuildCard
            key={id}
            dataItem={id}
            icon={cabinIcon(id)}
            name={name}
            tag={tag}
            cost={cost}
            cozy={cozy}
            active={mode?.type === 'placeIndoor' && mode.item === id}
            disabled={!canAfford(inventory, cost)}
            actionLabel="Place"
            onAction={() => onMode({ type: 'placeIndoor', item: id })}
          />
        )
      })}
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
  const [section, setSection] = useState<SectionId>('Production')
  const save = useIslaStore()
  const inside = useSyncExternalStore(subscribeScene, getScene) === 'cabin'
  const [room, setRoom] = useState<keyof typeof ROOMS>('Furniture')
  const { uiIcons } = getAtlas()

  return (
    <>
      <p className="mt-0 mb-1.5" data-cozy>
        Cozy Score: {cozyScore(save)}
      </p>
      <div className="flex flex-wrap gap-1" role="tablist">
        {inside
          ? (Object.keys(ROOMS) as (keyof typeof ROOMS)[]).map((name) => (
              <PixelButton
                key={name}
                role="tab"
                aria-selected={room === name}
                active={room === name}
                onClick={() => {
                  setRoom(name)
                  onMode(null)
                }}
              >
                {name}
              </PixelButton>
            ))
          : SECTIONS.map(({ id, label, icon }) => (
              <PixelButton
                key={id}
                role="tab"
                aria-selected={section === id}
                active={section === id}
                className="flex items-center gap-1"
                onClick={() => {
                  setSection(id)
                  onMode(null)
                }}
              >
                <img className="pixelated shrink-0" src={uiIcons[icon].url} width={16} height={16} alt="" />
                <span>{label}</span>
              </PixelButton>
            ))}
      </div>
      {inside ? (
        <Furnishings group={ROOMS[room]} mode={mode} onMode={onMode} />
      ) : section === 'Production' ? (
        <ProductionSection mode={mode} onMode={onMode} />
      ) : section === 'Ranch & Farm' ? (
        <RanchSection mode={mode} onMode={onMode} />
      ) : section === 'Core & Landmarks' ? (
        <CoreLandmarksSection mode={mode} onMode={onMode} />
      ) : (
        <DecorSection mode={mode} onMode={onMode} />
      )}
    </>
  )
}
