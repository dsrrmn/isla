/**
 * Coffee Maker modal inside the Cabin.
 * Supports Fresh Island Coffee, Americano, and Caramel Macchiato.
 * In Together Mode, brewing leaves a free second cup of that exact drink ready for your partner.
 */
import { getAtlas } from '../../assets/atlas.ts'
import * as sfx from '../../audio/sfx.ts'
import { RESOURCES } from '../../game/config/economy.ts'
import { canAfford } from '../../game/state/rules.ts'
import {
  COFFEE_DRINK_BY_ID,
  COFFEE_DRINKS,
  type CoffeeDrinkId,
} from '../../game/state/livestock.ts'
import { dispatch, useIslaStore } from '../../game/state/useIslaStore.ts'
import { Modal, PixelButton } from '../hud/ui.tsx'

const COST_LABELS = (cost: Record<string, number | undefined>) =>
  Object.entries(cost)
    .filter(([, n]) => (n ?? 0) > 0)
    .map(([k, n]) => `${n} ${RESOURCES.find((r) => r.key === k)?.label ?? k}`)
    .join(' + ')

export function CoffeeModal({ onClose }: { onClose: () => void }) {
  const save = useIslaStore()
  const { uiIcons } = getAtlas()
  const icons = uiIcons as Record<string, { url: string }>
  const readyId = (save.coffeeReadyDrink as CoffeeDrinkId) || 'fresh_coffee'
  const readyDrink = COFFEE_DRINK_BY_ID[readyId] ?? COFFEE_DRINKS[0]

  return (
    <Modal title="Coffee Maker" onClose={onClose}>
      <p className="mt-0 mb-2 text-[11px] opacity-85">
        Pick a drink to brew.
        {save.shared?.together && ' In Together Mode, brewing leaves a free cup of the same drink for your partner.'}
      </p>

      <div className="mb-2 flex flex-col gap-1.5">
        {COFFEE_DRINKS.map((drink) => {
          const affordable = canAfford(save.inventory, drink.cost)
          const iconUrl = icons[drink.icon]?.url ?? uiIcons.icon_coconut_coffee.url
          return (
            <div key={drink.id} className="frame frame-slot flex items-center gap-2 p-1.5">
              <img className="pixelated shrink-0" src={iconUrl} width={28} height={28} alt="" />
              <div className="min-w-0 flex-1">
                <div className="font-bold">{drink.name}</div>
                <div className="text-[10px] opacity-85">
                  {drink.buffLabel} ({drink.minutes}m)
                </div>
                <div className="text-[10px] opacity-75">{COST_LABELS(drink.cost)}</div>
              </div>
              <PixelButton
                active={affordable}
                disabled={!affordable}
                onClick={async () => {
                  if (await dispatch({ type: 'brewCoffee', drink: drink.id as CoffeeDrinkId })) {
                    sfx.sfxCoin()
                    onClose()
                  }
                }}
              >
                Brew
              </PixelButton>
            </div>
          )
        })}
      </div>

      {save.coffeeReady && (
        <div className="frame frame-active mb-2 flex items-center gap-2 p-1.5">
          <img
            className="pixelated shrink-0"
            src={icons[readyDrink.icon]?.url ?? uiIcons.icon_coconut_coffee.url}
            width={24}
            height={24}
            alt=""
          />
          <span className="min-w-0 flex-1 text-[11px]">
            Ready cup: <strong>{readyDrink.name}</strong>
          </span>
          <PixelButton
            active
            onClick={async () => {
              if (await dispatch({ type: 'claimCoffee' })) {
                sfx.sfxCoin()
                onClose()
              }
            }}
          >
            Claim
          </PixelButton>
        </div>
      )}

      <div className="flex justify-end">
        <PixelButton onClick={onClose}>Close</PixelButton>
      </div>
    </Modal>
  )
}
