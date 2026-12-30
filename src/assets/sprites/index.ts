import { animals } from './animals.ts'
import { avatarsFemale, avatarsMale, hats } from './avatars.ts'
import { farm, farmIcons, farmStructures } from './farm.ts'
import { fishingIcons, fishingProps } from './fishing.ts'
import { foodIcons } from './food.ts'
import { helpers } from './helpers.ts'
import { expandedRecipeIcons } from './expandedRecipes.ts'
import { stepOBuildings, stepOIcons } from './stepO.ts'
import { workstationBuildings, workstationIcons } from './workstations.ts'
import { cabinExterior, cabinIcons, indoorDecor } from './indoorDecor.ts'
import { landmarks } from './landmarks.ts'
import { nodes } from './nodes.ts'
import { blueprintSprites, poiSprites } from './pois.ts'
import { productionBuildings, productionIcons } from './production.ts'
import { structures } from './structures.ts'
import { terrain } from './terrain.ts'
import { uiFrames, uiIcons } from './uiIcons.ts'

export const spriteSheets = {
  terrain,
  nodes,
  helpers,
  landmarks: { ...landmarks, ...cabinExterior },
  indoor: indoorDecor,
  structures: { ...structures, ...blueprintSprites, ...farmStructures, ...productionBuildings, ...workstationBuildings, ...stepOBuildings },
  farm,
  animals,
  fishing: fishingProps,
  pois: poiSprites,
  avatarsMale,
  avatarsFemale,
  hats,
  uiIcons: { ...uiIcons, ...cabinIcons, ...farmIcons, ...productionIcons, ...fishingIcons, ...foodIcons, ...workstationIcons, ...expandedRecipeIcons, ...stepOIcons },
  uiFrames,
}
