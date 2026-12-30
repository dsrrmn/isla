/**
 * Categorized Resource Bag modal (replaces the fixed top resource bar so the island
 * canvas fills the full viewport height on iPhone SE / mobile portrait / desktop).
 * Strictly zero Unicode emojis and locked 20-color palette pixel icons.
 */
import { useState } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import { RESOURCES, type Resource } from '../../game/config/economy.ts'
import { useIslaStore } from '../../game/state/useIslaStore.ts'
import { Modal, PixelButton } from '../hud/ui.tsx'

const CATEGORIES: { name: string; keys: Resource[] }[] = [
  {
    name: 'Raw Materials',
    keys: [
      'wood',
      'stone',
      'clay',
      'ironOre',
      'obsidian',
      'crystal',
      'fish',
      'fishSnapper',
      'fishLagoonCarp',
      'fishDeepTuna',
      'fishLantern',
      'fishGoldenKoi',
    ],
  },
  {
    name: 'Refined & Crafted',
    keys: [
      'planks',
      'cutStone',
      'ironIngot',
      'ironNails',
      'forgedSteel',
      'wovenCloth',
      'sturdyRope',
      'glassPane',
      'starlightGlass',
      'charcoal',
      'firedBricks',
      'ceramicPot',
      'smoothCobble',
      'woodChips',
      'bambooSlats',
      'woodenStakes',
      'shippingCrate',
      'bait',
    ],
  },
  {
    name: 'Farm & Ranch',
    keys: [
      'sapling',
      'bambooShoot',
      'wheatSeeds',
      'pumpkinSeeds',
      'melonSeeds',
      'wildflowerSeeds',
      'wheat',
      'carrot',
      'potato',
      'pumpkin',
      'melonSlice',
      'berries',
      'coconuts',
      'milk',
      'egg',
      'truffle',
      'rawBeef',
      'rawPoultry',
      'rawPork',
      'leather',
      'feathers',
      'compost',
      'richMulch',
      'superFertilizer',
      'flour',
      'animalFeed',
      'fishFry',
      'lagoonFry',
      'goldenFry',
    ],
  },
  {
    name: 'Artisan & Currency',
    keys: [
      'butter',
      'agedCheese',
      'berryJam',
      'coconutSyrup',
      'pickledCarrots',
      'saltedFish',
      'beefJerky',
      'smokedBacon',
      'smokedPoultry',
      'curedLeather',
      'coconutCoffee',
      'berryTea',
      'melonFizz',
      'spicedMilk',
      'countryBread',
      'goldenScone',
      'islandHash',
      'berryTart',
      'truffleFlatbread',
      'shellCoins',
      'heartGems',
    ],
  },
]

export function BagModal({ onClose }: { onClose: () => void }) {
  const { inventory } = useIslaStore()
  const { uiIcons } = getAtlas()
  const [ownedOnly, setOwnedOnly] = useState(true)

  const byKey = new Map(RESOURCES.map((r) => [r.key, r]))

  return (
    <Modal title="Resource Bag" onClose={onClose}>
      <div className="mb-2 flex items-center justify-between gap-2 border-b-2 border-bark/40 pb-1.5">
        <PixelButton
          active={ownedOnly}
          onClick={() => setOwnedOnly((v) => !v)}
          className="min-h-10 px-2 text-[11px]"
        >
          {ownedOnly ? 'Owned Only (> 0)' : 'Show All'}
        </PixelButton>
        <PixelButton onClick={onClose} className="min-h-10 px-2 text-[11px]">
          Close
        </PixelButton>
      </div>

      <div className="flex max-h-[58dvh] flex-col gap-3 overflow-y-auto overscroll-contain pr-0.5">
        {CATEGORIES.map((cat) => {
          const items = cat.keys
            .map((key) => byKey.get(key))
            .filter((r): r is NonNullable<typeof r> => !!r && (!ownedOnly || inventory[r.key] > 0))
          if (items.length === 0) return null
          return (
            <div key={cat.name}>
              <h3 className="mt-0 mb-1.5 border-b border-bark/30 pb-0.5 text-[11px] font-bold">
                {cat.name}
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {items.map((r) => (
                  <div
                    key={r.key}
                    className="frame frame-slot flex items-center gap-1.5 px-1.5 py-1 text-foam"
                    data-bag-item={r.key}
                  >
                    <img
                      className="pixelated shrink-0"
                      src={uiIcons[r.icon].url}
                      width={22}
                      height={22}
                      alt=""
                    />
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="truncate text-[10px] opacity-85">{r.label}</div>
                      <div className="text-xs font-bold">{inventory[r.key].toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
        {ownedOnly &&
          CATEGORIES.every((c) => c.keys.every((k) => inventory[k] <= 0)) && (
            <p className="m-0 py-4 text-center opacity-75">
              Your bag is empty. Gather wood, stone, or fish on the island.
            </p>
          )}
      </div>
    </Modal>
  )
}
