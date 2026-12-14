/** Which place this player is looking at. Local to the device; presence tells the partner. */
export type Scene = 'island' | 'cabin'

let scene: Scene = 'island'
const listeners = new Set<() => void>()

export const getScene = (): Scene => scene
export function subscribeScene(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export function setScene(next: Scene): void {
  if (next === scene) return
  scene = next
  listeners.forEach((fn) => fn())
}
