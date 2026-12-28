/** How to play: a short tutorial and rundown of the whole game. */
import { Modal, PixelButton } from '../hud/ui.tsx'

const SECTIONS: [string, string[]][] = [
  [
    'First steps',
    [
      'Tap a palm, boulder or reef once and your islander keeps harvesting it.',
      'When a ring appears, tap as it meets the gold circle for 3x loot.',
      'Tap anywhere else to stop.',
      'Felled trees and mined boulders are gone for good, so explore new plots.',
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
    'Replanting',
    [
      'Felled trees drop saplings or bamboo shoots. Plant them from Build > Garden; they grow on their own.',
      'An emptied fishing spot leaves a Fish Fry. Tap the quiet pool to restock it.',
      'Tap open water beside the shore to cast a line. It is slow, but never runs out.',
    ],
  ],
  [
    'Farming',
    [
      'Make a Hoe and a Watering Can at the workbench. Pick what you hold with the slot, bottom left.',
      'Tap tall grass to cut it (not while holding the can or compost): it often hides seeds.',
      'Hoe open grass or highland, then tap the soil holding a seed, carrot or potato.',
      'Soil near water or a Stone Well stays wet and grows fastest. Watering keeps it wet for 10 minutes.',
      'Rich Compost speeds a crop, sapling or bamboo shoot. Ripe crops are picked with a tap.',
    ],
  ],
  [
    'Animals',
    [
      'Hold food an animal likes and it follows: wheat for cows, seeds for chickens, carrots or potatoes for pigs.',
      'Build a pen with Wooden Fences and a Fence Gate, lead them in, then walk out by yourself.',
      'Tap an animal holding its food to feed it. Two fed adults close together have a baby.',
      'Fed animals leave milk, eggs or truffles. Tap the animal to collect.',
    ],
  ],
  [
    'Workstations & Shelters',
    [
      'Deep Quarry turns planks and wood into Stone plus bonus Clay or Iron Ore.',
      'Composter brews spare seeds or crops into Rich Compost. Fish Hatchery breeds Fish Fry.',
      'Animal Barn and Chicken Coop hold feed troughs, auto-feed nearby herds, collect drops, and let you name animals.',
      'Seed Mill & Silo turns crops into extra seeds and tracks stored animal feed.',
      'Brick Oven bakes farm produce into Island Meals for 15m buffs or Shell Coins.',
    ],
  ],
  [
    'Making it home',
    [
      'Place decor from the Build tab. Edit layout moves, turns or refunds it. R also rotates.',
      'The signboard and Harvest Chest can be moved from Build > Stations.',
      'Save up for the Island Cabin, tap it to walk inside and furnish it. Leave by the doormat.',
      'Everything you place adds to your Cozy Score.',
    ],
  ],
  [
    'Playing together',
    [
      'While you are both here, everything runs twice as fast.',
      'A meteoric geode may fall. It waits until you have both tapped it, then pays out Heart Gems.',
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
