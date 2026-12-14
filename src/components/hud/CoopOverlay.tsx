/** Over the island: the Together Aura badge, Heart Gems and the emote wheel. */
import { useEffect, useSyncExternalStore } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import type { TapTarget } from '../../game/engine/canvasRenderer.ts'
import { getScene, subscribeScene } from '../../game/state/scene.ts'
import {
  EMOTES,
  getPartnerId,
  getPartnerScene,
  sendEmote,
  subscribePartner,
} from '../../game/state/together.ts'
import { useIslaStore } from '../../game/state/useIslaStore.ts'

const WHEEL = 4 * 48 + 3 * 4

export function CoopOverlay({
  self,
  onClose,
}: {
  self: Extract<TapTarget, { type: 'self' }> | null
  onClose: () => void
}) {
  const { shared, inventory } = useIslaStore()
  const together = useSyncExternalStore(subscribePartner, getPartnerId) !== null
  const { uiIcons } = getAtlas()
  const scene = useSyncExternalStore(subscribeScene, getScene)
  const partnerScene = useSyncExternalStore(subscribePartner, getPartnerScene)
  // where to meet them; nothing to say while you are both out on the island
  const where = partnerScene === 'cabin' ? 'In the Cabin' : scene === 'cabin' ? 'On the Island' : null

  // the wheel closes itself if the player walks off without choosing
  useEffect(() => {
    if (!self) return
    const timer = setTimeout(onClose, 5000)
    return () => clearTimeout(timer)
  }, [self, onClose])

  return (
    <>
      {shared && (
        <div className="pointer-events-none absolute top-1.5 left-1.5 flex flex-col items-start gap-1 text-xs text-ink mland:top-14">
          {together && (
            <span className="frame frame-active flex items-center gap-1 px-1 font-bold" data-together>
              <img className="pixelated" src={uiIcons.emote_heart.url} width={16} height={16} alt="" />
              2x Together
            </span>
          )}
          {together && where && (
            <span className="frame frame-panel flex items-center gap-1 px-1" data-partner-scene={partnerScene}>
              <img
                className="pixelated"
                src={uiIcons[partnerScene === 'cabin' ? 'icon_cabin' : 'icon_recenter'].url}
                width={16}
                height={16}
                alt=""
              />
              {where}
            </span>
          )}
          <span className="frame frame-panel flex items-center gap-1 px-1" data-gems={inventory.heartGems}>
            <img className="pixelated" src={uiIcons.icon_heart_gem.url} width={16} height={16} alt="Heart Gems" />
            {inventory.heartGems}
          </span>
        </div>
      )}
      {self && (
        <div
          className="absolute z-10 flex gap-1"
          style={{
            left: Math.max(4, Math.min(self.x - WHEEL / 2, self.stage.width - WHEEL - 4)),
            top: Math.max(4, Math.min(self.y - 56, self.stage.height - 52)),
          }}
          role="menu"
          aria-label="Emotes"
        >
          {EMOTES.map((emote) => (
            <button
              key={emote}
              type="button"
              role="menuitem"
              className="frame frame-button grid size-12 cursor-pointer place-items-center p-0"
              aria-label={emote.replace('emote_', '')}
              onClick={() => {
                sendEmote(emote)
                onClose()
              }}
            >
              <img className="pixelated" src={uiIcons[emote].url} width={32} height={32} alt="" />
            </button>
          ))}
        </div>
      )}
    </>
  )
}
