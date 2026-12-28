/**
 * Compact pixel picker modal for assigning a crop to a placed Crop Sign.
 * Displays connected farmland tile count and warns if two signs share one patch.
 * Zero emojis, zero external assets, locked 20-color palette.
 */
import { getAtlas } from '../../assets/atlas.ts'
import * as sfx from '../../audio/sfx.ts'
import { FARM_CROP_IDS, FARM_CROPS, type FarmCrop } from '../../game/config/farming.ts'
import { RESOURCES } from '../../game/config/economy.ts'
import { resolveCropPatches } from '../../game/state/cropSigns.ts'
import { dispatch, useIslaStore } from '../../game/state/useIslaStore.ts'
import { Modal, PixelButton } from '../hud/ui.tsx'

export function CropSignModal({
  signKey,
  onClose,
}: {
  signKey: string
  onClose: () => void
}) {
  const save = useIslaStore()
  const { uiIcons } = getAtlas()
  const current = save.cropSigns?.[signKey] ?? null
  const { patchesBySign, contested } = resolveCropPatches(save)
  const count = patchesBySign.get(signKey)?.length ?? 0
  const isContested = contested.has(signKey)

  const iconUrl = (crop: FarmCrop) => {
    const res = RESOURCES.find((r) => r.key === FARM_CROPS[crop].seed)
    return res ? uiIcons[res.icon].url : null
  }

  const pick = async (crop: FarmCrop | null) => {
    if (await dispatch({ type: 'setCropSign', key: signKey, crop })) {
      sfx.sfxCoin()
      onClose()
    }
  }

  return (
    <Modal title="Crop Sign" onClose={onClose}>
      <p className="mt-0 mb-2">
        Controls <strong>{count}</strong> Farmland {count === 1 ? 'Tile' : 'Tiles'}.
        {count === 0 && ' Place this sign beside tilled farmland.'}
      </p>
      {isContested && (
        <p className="frame frame-slot mt-0 mb-2 px-1.5 py-1 text-[11px] text-gold">
          Shared patch: another Crop Sign touches this connected field. Each tile follows its nearest sign.
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <PixelButton
          active={current === null}
          className="flex min-h-11 w-full items-center justify-between px-2 text-left"
          onClick={() => void pick(null)}
        >
          <span>None (Unassigned)</span>
        </PixelButton>
        {FARM_CROP_IDS.map((crop) => {
          const url = iconUrl(crop)
          return (
            <PixelButton
              key={crop}
              active={current === crop}
              className="flex min-h-11 w-full items-center gap-2 px-2 text-left"
              onClick={() => void pick(crop)}
            >
              {url && <img className="pixelated shrink-0" src={url} width={22} height={22} alt="" />}
              <span className="capitalize">{crop}</span>
            </PixelButton>
          )
        })}
      </div>
      <div className="mt-2 flex justify-end">
        <PixelButton onClick={onClose}>Close</PixelButton>
      </div>
    </Modal>
  )
}
