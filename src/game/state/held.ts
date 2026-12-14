/** What this player has in hand. It belongs to the device, not to the shared island. */
import type { Inventory } from '../config/economy.ts'
import { CAN_CHARGES } from '../config/farming.ts'
import type { Held } from './farm.ts'

// shortcut: the can is refilled by a reload; save the charges if water ever costs anything
let state: { held: Held; water: number } = { held: null, water: CAN_CHARGES }
const listeners = new Set<() => void>()

export const getHeld = () => state
/** What is really in hand: something used up is not. */
export const heldNow = (inventory: Inventory): Held => (state.held && inventory[state.held] > 0 ? state.held : null)
export const subscribeHeld = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export function setHeld(change: Partial<typeof state>): void {
  state = { ...state, ...change }
  listeners.forEach((fn) => fn())
}
