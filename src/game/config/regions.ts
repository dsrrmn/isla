/** Which biome a tile belongs to. Shared by the map generator, plot names and the minimap. */
export type Region = 'cove' | 'bamboo' | 'coral' | 'highlands' | 'obsidian'

/** The 16x16 heart of the world is Starter Cove; the rest fans out from it by compass angle. */
export function regionOf(x: number, y: number): Region {
  if (x >= 24 && x < 40 && y >= 24 && y < 40) return 'cove'
  // 0 = east, 90 = south
  const angle = (Math.atan2(y - 31.5, x - 31.5) * 180) / Math.PI
  if (angle >= -67 && angle < 35) return 'highlands'
  if (angle >= 35 && angle < 122) return 'coral'
  if (angle >= -157 && angle < -67) return 'obsidian'
  return 'bamboo'
}

export const REGION_NAMES: Record<Region, string> = {
  cove: 'Starter Cove',
  bamboo: 'Bamboo Woods',
  coral: 'Coral Shallows',
  highlands: 'Amber Highlands',
  obsidian: 'Obsidian Caldera',
}
