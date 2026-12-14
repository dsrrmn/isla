/** How to play: a short tutorial and rundown of the whole game. */
import { Modal, PixelButton } from '../hud/ui.tsx'

const SECTIONS: [string, string[]][] = [
  [
    'First steps',
    [
      'Tap a palm, boulder or tide pool once and your islander keeps harvesting it.',
      'When a ring appears, tap as it meets the gold circle for 3x loot.',
      'Tap anywhere else to stop.',
    ],
  ],
  [
    'Getting around',
    [
      'Drag to look around. Pinch or scroll to zoom.',
      'The target button, top right, centres on your islander. The map button, bottom right, shows the whole world.',
    ],
  ],
  [
    'Crafting and helpers',
    [
      'Tap the sawmill for planks and the kiln for cut stone. The workbench upgrades your tools.',
      'Hire helpers in the Helpers tab. What they gather waits in the Harvest Chest until you tap it.',
    ],
  ],
  [
    'Growing the island',
    [
      'Tap a misted plot beside your land to buy it. Further plots cost more.',
      'Caches and ruins hide in the mist: open the caches, repair the ruins for lasting perks.',
      'Build > Landmarks holds the Lighthouse, which lets the chest hold more.',
    ],
  ],
  [
    'Making it home',
    [
      'Place decor from the Build tab. Edit layout moves it or refunds it.',
      'Save up for the Island Cabin, tap it to walk inside and furnish it. Leave by the doormat.',
      'Everything you place adds to your Cozy Score.',
    ],
  ],
  [
    'Playing together',
    [
      'While you are both here, everything runs twice as fast.',
      'Meteoric geodes may fall: both tap one within 10 seconds to crack it for Heart Gems.',
      'Tap your islander for emotes, hold a tile to ping it, and leave notes on the signboard.',
    ],
  ],
]

export function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="How to play" onClose={onClose}>
      {/* first, so the dialog's initial focus does not scroll to the end */}
      <div className="mb-2 flex justify-end">
        <PixelButton active onClick={onClose}>
          Close
        </PixelButton>
      </div>
      {SECTIONS.map(([title, lines]) => (
        <section key={title}>
          <h3 className="mt-0 mb-1 text-xs">{title}</h3>
          <ul className="mt-0 mb-2 pl-4 leading-relaxed">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
    </Modal>
  )
}
