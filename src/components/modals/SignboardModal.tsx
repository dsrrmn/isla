import { useState } from 'react'
import { SIGN_MAX } from '../../game/config/economy.ts'
import { cleanSign } from '../../game/state/rules.ts'
import { dispatch, getIslaState } from '../../game/state/useIslaStore.ts'
import { Modal, PixelButton } from '../hud/ui.tsx'

/** Parchment note shared by both islanders. */
export function SignboardModal({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState(() => getIslaState().sign)

  return (
    <Modal title="Island Signboard" onClose={onClose}>
      {getIslaState().shared?.signAuthor && (
        <p className="mt-0 mb-1.5" data-author>
          Last note by {getIslaState().shared!.signAuthor}
        </p>
      )}
      <textarea
        className="block w-full resize-none border-2 border-bark bg-foam p-2 font-[inherit] text-base text-ink"
        rows={5}
        maxLength={SIGN_MAX}
        value={text}
        placeholder="Leave a note for your island partner."
        aria-label="Island message"
        onChange={(e) => setText(cleanSign(e.target.value))}
      />
      <div className="mt-2 flex items-center gap-1.5">
        <span className="mr-auto" data-count>
          {text.length}/{SIGN_MAX}
        </span>
        <PixelButton
          active
          onClick={async () => {
            await dispatch({ type: 'sign', text })
            onClose()
          }}
        >
          Save
        </PixelButton>
        <PixelButton onClick={onClose}>Close</PixelButton>
      </div>
    </Modal>
  )
}
