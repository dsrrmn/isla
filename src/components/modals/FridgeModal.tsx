/**
 * Retro Fridge ("Chilled Pantry") modal inside the Cabin.
 * Shows cooked dishes, drinks, dairy, and raw/smoked meats.
 * Eating from the fridge grants a +15% Chilled Freshness buff duration bonus.
 * Strictly zero emojis, zero external assets, zero mangoes.
 */
import { useState } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import * as sfx from '../../audio/sfx.ts'
import { RESOURCES, type Resource } from '../../game/config/economy.ts'
import { lookupDish } from '../../game/state/cooking.ts'
import { sendDishSharedBroadcast } from '../../game/state/together.ts'
import { dispatch, useIslaStore } from '../../game/state/useIslaStore.ts'
import { Modal, PixelButton } from '../hud/ui.tsx'

const CHILLED_KEYS: Resource[] = [
  'milk',
  'egg',
  'butter',
  'agedCheese',
  'rawBeef',
  'rawPoultry',
  'rawPork',
  'beefJerky',
  'smokedBacon',
  'smokedPoultry',
  'coconutCoffee',
  'berryTea',
  'melonFizz',
  'spicedMilk',
]

export function FridgeModal({ onClose }: { onClose: () => void }) {
  const save = useIslaStore()
  const { uiIcons } = getAtlas()
  const [note, setNote] = useState('')
  const pantryEntries = Object.entries(save.pantry ?? {}).filter(
    ([, slot]) => slot.normal > 0 || slot.star > 0,
  )
  const tables = save.cabinDecor.filter((d) => d.id === 'wooden_table')
  const chilledItems = CHILLED_KEYS.map((key) => ({
    key,
    count: save.inventory[key] ?? 0,
    def: RESOURCES.find((r) => r.key === key)!,
  })).filter((e) => e.count > 0)

  const iconOf = (name: string) =>
    (uiIcons as Record<string, { url: string }>)[name]?.url ?? uiIcons.icon_wood.url

  return (
    <Modal title="Chilled Pantry" onClose={onClose}>
      <p className="mt-0 mb-2 text-[11px] opacity-85">
        Eating from the Retro Fridge grants <strong>+15% buff duration</strong> (Chilled Freshness).
      </p>

      <h3 className="m-0 mb-1 font-title text-[10px]">Cooked Dishes</h3>
      {pantryEntries.length === 0 ? (
        <p className="mt-0 mb-2 text-[11px] opacity-75">No cooked dishes chilled yet.</p>
      ) : (
        <div className="mb-2 flex flex-col gap-1.5">
          <input
            type="text"
            className="min-h-9 w-full border-2 border-ink bg-foam px-1.5 text-xs text-ink"
            maxLength={60}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder="Optional note when sharing..."
            aria-label="Share note"
          />
          {pantryEntries.map(([dishId, slot]) => {
            const def = lookupDish(dishId)
            if (!def) return null
            const star = slot.star > 0
            return (
              <div key={dishId} className="frame frame-slot flex flex-col gap-1 p-1.5">
                <div className="flex items-center gap-2">
                  <img className="pixelated shrink-0" src={iconOf(def.icon)} width={24} height={24} alt="" />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">
                      {def.name} ({slot.normal + slot.star})
                    </div>
                    <div className="text-[10px] opacity-80">{def.buffLabel}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  <PixelButton
                    active
                    onClick={async () => {
                      if (await dispatch({ type: 'eatDishChilled', dishId, star })) sfx.sfxCoin()
                    }}
                  >
                    Eat (+15%)
                  </PixelButton>
                  <PixelButton
                    onClick={async () => {
                      if (await dispatch({ type: 'shareDish', dishId, star, note: note.trim() })) {
                        sendDishSharedBroadcast(def.name, note.trim())
                        sfx.sfxCoin()
                      }
                    }}
                  >
                    Share
                  </PixelButton>
                  {tables.map((t, idx) => (
                    <PixelButton
                      key={`${t.x},${t.y}`}
                      onClick={async () => {
                        if (
                          await dispatch({
                            type: 'serveDish',
                            dishId,
                            star,
                            tableKey: `${t.x},${t.y}`,
                          })
                        ) {
                          sfx.sfxCoin()
                        }
                      }}
                    >
                      Serve Table {tables.length > 1 ? idx + 1 : ''}
                    </PixelButton>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <h3 className="m-0 mb-1 font-title text-[10px]">Dairy, Drinks &amp; Cuts</h3>
      {chilledItems.length === 0 ? (
        <p className="mt-0 mb-2 text-[11px] opacity-75">No chilled ingredients stored.</p>
      ) : (
        <div className="mb-2 grid grid-cols-2 gap-1">
          {chilledItems.map(({ key, count, def }) => (
            <div key={key} className="frame frame-slot flex items-center gap-1.5 px-1.5 py-1 text-[11px]">
              <img className="pixelated shrink-0" src={iconOf(def.icon)} width={18} height={18} alt="" />
              <span className="truncate">{def.label}</span>
              <strong className="ml-auto">{count}</strong>
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-end">
        <PixelButton onClick={onClose}>Close</PixelButton>
      </div>
    </Modal>
  )
}
