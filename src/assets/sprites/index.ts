import { animals } from './animals.ts'
import { avatarsFemale, avatarsMale, hats } from './avatars.ts'
import { farm, farmIcons, farmStructures } from './farm.ts'
import { helpers } from './helpers.ts'
import { cabinExterior, cabinIcons, indoorDecor } from './indoorDecor.ts'
import { landmarks } from './landmarks.ts'
import { nodes } from './nodes.ts'
import { blueprintSprites, poiSprites } from './pois.ts'
import { structures } from './structures.ts'
import { terrain } from './terrain.ts'
import { uiFrames, uiIcons } from './uiIcons.ts'

export const spriteSheets = {
  terrain,
  nodes,
  helpers,
  landmarks: { ...landmarks, ...cabinExterior },
  indoor: indoorDecor,
  structures: { ...structures, ...blueprintSprites, ...farmStructures },
  farm,
  animals,
  pois: poiSprites,
  avatarsMale,
  avatarsFemale,
  hats,
  uiIcons: { ...uiIcons, ...cabinIcons, ...farmIcons },
  uiFrames,
}
