/** Over the island: the Together Aura badge, Heart Gems and the emote wheel. */
import { useEffect, useSyncExternalStore } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import { BUFF_IDS, BUFF_META } from '../../game/config/production.ts'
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
import { useNow } from './ui.tsx'

const WHEEL = 4 * 48 + 3 * 4

export function EmoteWheel({
  self,
  onClose,
}: {
  self: Extract<TapTarget, { type: 'self' }> | null
  onClose: () => void
}) {
  const { uiIcons } = getAtlas()

  // the wheel closes itself if the player walks off without choosing
  useEffect(() => {
    if (!self) return
    const timer = setTimeout(onClose, 5000)
    return () => clearTimeout(timer)
  }, [self, onClose])

  if (!self) return null
  return (
    <div
      className="pointer-events-auto absolute z-30 flex gap-1"
      style={{
        left: Math.max(4, Math.min(self.x - WHEEL / 2, self.stage.width - WHEEL - 4)),
        top: Math.max(4, Math.min(self.y - 56, self.stage.height - 52)),
      }}
      role="menu"
      aria-label="Emotes"
      onPointerDown={(e) => e.stopPropagation()}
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
  )
}

export function CoopOverlay({
  self,
  onClose,
}: {
  self: Extract<TapTarget, { type: 'self' }> | null
  onClose: () => void
}) {
  const { shared, inventory, buffs } = useIslaStore()
  const anyBuff = BUFF_IDS.some((id) => (buffs?.[id] ?? 0) > Date.now())
  const now = useNow(5000, anyBuff)
  const activeBuffs = BUFF_IDS.filter((id) => (buffs?.[id] ?? 0) > now)
  const together = useSyncExternalStore(subscribePartner, getPartnerId) !== null
  const { uiIcons } = getAtlas()
  const scene = useSyncExternalStore(subscribeScene, getScene)
  const partnerScene = useSyncExternalStore(subscribePartner, getPartnerScene)
  // where to meet them; nothing to say while you are both out on the island
  const where = partnerScene === 'cabin' ? 'In the Cabin' : scene === 'cabin' ? 'On the Island' : null

  return (
    <>
      {(shared || activeBuffs.length > 0) && (
        <div className="flex flex-col items-start gap-1 text-[10px] text-ink desk:text-xs">
          {shared && together && (
            <span className="frame frame-active flex shrink-0 items-center gap-1 px-1 font-bold" data-together>
              <img className="pixelated" src={uiIcons.emote_heart.url} width={14} height={14} alt="" />
              2x Together
            </span>
          )}
          {shared && together && where && (
            <span className="frame frame-panel flex shrink-0 items-center gap-1 px-1" data-partner-scene={partnerScene}>
              <img
                className="pixelated"
                src={uiIcons[partnerScene === 'cabin' ? 'icon_cabin' : 'icon_recenter'].url}
                width={14}
                height={14}
                alt=""
              />
              {where}
            </span>
          )}
          {shared && (
            <span className="frame frame-panel flex shrink-0 items-center gap-1 px-1" data-gems={inventory.heartGems}>
              <img className="pixelated" src={uiIcons.icon_heart_gem.url} width={14} height={14} alt="Heart Gems" />
              {inventory.heartGems}
            </span>
          )}
          {activeBuffs.map((id) => {
            const meta = BUFF_META[id]
            const mins = Math.max(1, Math.ceil(((buffs?.[id] ?? 0) - now) / 60_000))
            return (
              <span key={id} className="frame frame-active flex shrink-0 items-center gap-1 px-1" title={meta.label}>
                <img
                  className="pixelated"
                  src={uiIcons[meta.icon as keyof typeof uiIcons].url}
                  width={14}
                  height={14}
                  alt={meta.label}
                />
                {meta.short} {mins}m
              </span>
            )
          })}
        </div>
      )}
      <EmoteWheel self={self} onClose={onClose} />
    </>
  )
}
