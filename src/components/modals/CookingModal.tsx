/**
 * Step I Cooking Recipe Book & Dish Sharing modal.
 * Accessible from Brick Oven outside or Kitchen Stove inside the Cabin.
 * Supports 4 categories (14 dishes), mastery, Star-Quality dishes, Pantry (Eat/Sell/Share/Serve),
 * and Partner's Shared Plate (+50% duration + 1 Heart Gem once/day). Zero emojis, zero mangoes.
 */
import { useState } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import * as sfx from '../../audio/sfx.ts'
import {
  DISH_CATEGORIES,
  SHARED_NOTE_MAX,
  STAR_COIN_MULT,
  starChanceFor,
  type DishCategory,
} from '../../game/config/cooking.ts'
import { ALL_DISHES, lookupDish } from '../../game/state/cooking.ts'
import { canAfford } from '../../game/state/rules.ts'
import { postActivity } from '../../game/state/storageAdapter.ts'
import { sendDishShared } from '../../game/state/together.ts'
import { dispatch, useIslaStore } from '../../game/state/useIslaStore.ts'
import { CostList, Modal, PixelButton } from '../hud/ui.tsx'

export function CookingModal({
  stationLevel = 1,
  onClose,
}: {
  stationLevel?: number
  onClose: () => void
}) {
  const save = useIslaStore()
  const { uiIcons } = getAtlas()
  const [tab, setTab] = useState<DishCategory | 'Pantry'>('Skewers & Mains')
  const [sharing, setSharing] = useState<{ dishId: string; star: boolean } | null>(null)
  const [note, setNote] = useState('')
  const tables = save.cabinDecor.filter((d) => d.id === 'wooden_table')
  const plate = save.sharedPlate

  const pantryEntries = ALL_DISHES.flatMap((d) => {
    const slot = save.pantry?.[d.id]
    if (!slot) return []
    const out: { dish: typeof d; star: boolean; count: number }[] = []
    if (slot.star > 0) out.push({ dish: d, star: true, count: slot.star })
    if (slot.normal > 0) out.push({ dish: d, star: false, count: slot.normal })
    return out
  })

  return (
    <Modal title="Recipe Book" onClose={onClose}>
      {plate && (
        <div className="frame frame-active mb-2 p-1.5" data-shared-plate>
          <div className="flex items-center gap-2">
            <img
              className="pixelated shrink-0"
              src={uiIcons[(lookupDish(plate.dishId)?.icon ?? 'food_country_loaf') as keyof typeof uiIcons].url}
              width={28}
              height={28}
              alt=""
            />
            <div className="min-w-0 flex-1">
              <div className="font-bold">
                Shared: {lookupDish(plate.dishId)?.name}
                {plate.star ? ' *' : ''}
              </div>
              {plate.note && <div className="opacity-90">{plate.note}</div>}
              <div className="opacity-80">+50% buff duration & daily Heart Gem</div>
            </div>
            <PixelButton
              active
              onClick={async () => {
                if (await dispatch({ type: 'eatSharedPlate' })) sfx.sfxCrit()
              }}
            >
              Eat
            </PixelButton>
          </div>
        </div>
      )}

      <div className="mb-2 flex flex-wrap gap-1" role="tablist">
        {[...DISH_CATEGORIES, 'Pantry' as const].map((name) => (
          <PixelButton
            key={name}
            role="tab"
            aria-selected={tab === name}
            active={tab === name}
            onClick={() => setTab(name)}
          >
            {name === 'Pantry' ? `Pantry (${pantryEntries.reduce((n, e) => n + e.count, 0)})` : name}
          </PixelButton>
        ))}
      </div>

      {tab === 'Pantry' ? (
        pantryEntries.length === 0 ? (
          <p className="m-0 opacity-80">Cook a dish from the Recipe Book to eat, share, sell, or serve on your Cabin table.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {pantryEntries.map(({ dish, star, count }) => (
              <div key={`${dish.id}-${star ? 's' : 'n'}`} className="border-b-2 border-bark/25 pb-1.5">
                <div className="flex items-center gap-2">
                  <img className="pixelated shrink-0" src={uiIcons[dish.icon as keyof typeof uiIcons].url} width={28} height={28} alt="" />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">
                      {dish.name}
                      {star ? ' *' : ''} x{count}
                    </div>
                    <div className="opacity-85">
                      {dish.buffLabel} ({Math.round(dish.minutes * (star ? 1.35 : 1))}m)
                    </div>
                  </div>
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  <PixelButton
                    active
                    onClick={async () => {
                      if (await dispatch({ type: 'eatDish', dishId: dish.id, star })) sfx.sfxCrit()
                    }}
                  >
                    Eat
                  </PixelButton>
                  <PixelButton
                    onClick={() => {
                      setSharing({ dishId: dish.id, star })
                      setNote('Made this for you')
                    }}
                  >
                    Share
                  </PixelButton>
                  <PixelButton
                    onClick={async () => {
                      if (await dispatch({ type: 'sellDish', dishId: dish.id, star })) sfx.sfxCoin()
                    }}
                  >
                    +{Math.round(dish.coins * (star ? STAR_COIN_MULT : 1))}
                  </PixelButton>
                  {tables.map((t, i) => (
                    <PixelButton
                      key={`${t.x},${t.y}`}
                      onClick={async () => {
                        if (
                          await dispatch({
                            type: 'serveTableDish',
                            tableKey: `${t.x},${t.y}`,
                            dishId: dish.id,
                            star,
                          })
                        ) {
                          sfx.sfxCoin()
                        }
                      }}
                    >
                      {tables.length > 1 ? `Table ${i + 1}` : 'Serve Table'}
                    </PixelButton>
                  ))}
                </div>
                {sharing && sharing.dishId === dish.id && sharing.star === star && (
                  <form
                    className="mt-1 flex items-center gap-1"
                    onSubmit={async (e) => {
                      e.preventDefault()
                      if (await dispatch({ type: 'shareDish', dishId: dish.id, star, note })) {
                        const who = save.shared?.players.find((p) => p.id === save.shared?.me)?.name ?? 'Islander'
                        postActivity(`${who} shared ${dish.name}`)
                        sendDishShared(dish.name, note)
                        sfx.sfxCoin()
                        setSharing(null)
                      }
                    }}
                  >
                    <input
                      type="text"
                      className="min-h-11 min-w-0 flex-1 border-2 border-ink bg-foam px-1.5 text-xs text-ink"
                      maxLength={SHARED_NOTE_MAX}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Short note"
                      aria-label="Share note"
                    />
                    <PixelButton active type="submit">
                      Send
                    </PixelButton>
                  </form>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="flex flex-col gap-1.5">
          {ALL_DISHES.filter((d) => d.category === tab).map((dish) => {
            const mastery = save.cookingMastery?.[dish.id] ?? 0
            const starPct = Math.round(starChanceFor(stationLevel, !!save.shared?.together, mastery) * 100)
            return (
              <div key={dish.id} className="flex items-center gap-2 border-b-2 border-bark/25 pb-1.5">
                <img className="pixelated shrink-0" src={uiIcons[dish.icon].url} width={28} height={28} alt="" />
                <div className="min-w-0 flex-1">
                  <div className="font-bold">
                    {dish.name} {mastery > 0 ? `(Cooked ${mastery})` : ''}
                  </div>
                  <div className="opacity-85">
                    {dish.buffLabel} ({dish.minutes}m) | Star {starPct}%
                  </div>
                  <CostList cost={dish.cost} have={save.inventory} />
                </div>
                <PixelButton
                  disabled={!canAfford(save.inventory, dish.cost)}
                  onClick={async () => {
                    if (await dispatch({ type: 'cookDish', dishId: dish.id, stationLevel })) {
                      const who = save.shared?.players.find((p) => p.id === save.shared?.me)?.name ?? 'Islander'
                      postActivity(`${who} cooked ${dish.name}`)
                      sfx.sfxCoin()
                    }
                  }}
                >
                  Cook
                </PixelButton>
              </div>
            )
          })}
        </div>
      )}

      <div className="mt-2 flex justify-end">
        <PixelButton onClick={onClose}>Close</PixelButton>
      </div>
    </Modal>
  )
}
