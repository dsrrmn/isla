/** Small external store: optimistic gathering, every other change goes through the adapter. */
import { useSyncExternalStore } from 'react'
import type { Resource } from '../config/economy.ts'
import type { AvatarLook } from '../engine/canvasRenderer.ts'
import { addResources, defaultSave, emptyInventory, type Action, type SaveData } from './rules.ts'
import { adapter, supabase, type StorageAdapter } from './storageAdapter.ts'

const FLUSH_MS = 1500

const store: StorageAdapter = adapter
const listeners = new Set<() => void>()
let state: SaveData = defaultSave()
let pending = emptyInventory()
/** drops sent to the server but not yet confirmed */
let inflight = emptyInventory()
let writing: Promise<void> = Promise.resolve()
let timer: ReturnType<typeof setTimeout> | undefined

/** Both players here: the server doubles yields, so the optimistic count does too. */
export const yieldMultiplier = (): number => (state.shared?.together ? 2 : 1)

/** Saved state plus the drops that have not been confirmed yet. */
function set(saved: SaveData): void {
  const extra = addResources(pending, inflight)
  const times = saved.shared?.together ? 2 : 1
  const inventory = { ...saved.inventory }
  for (const key of Object.keys(extra) as Resource[]) inventory[key] += extra[key] * times
  state = { ...saved, inventory }
  listeners.forEach((fn) => fn())
}

/** Loads the island and starts listening for the partner's changes. Online: call after login. */
export async function connect(): Promise<void> {
  set(await store.load())
  store.subscribe?.(set)
}

if (!supabase) void connect()

async function writeBatch(): Promise<void> {
  const batch = pending
  if (!Object.values(batch).some(Boolean)) return
  pending = emptyInventory()
  inflight = batch
  try {
    const saved = await store.apply({ type: 'gather', batch })
    inflight = emptyInventory()
    if (saved) set(saved)
  } catch (error) {
    inflight = emptyInventory()
    pending = addResources(pending, batch) // retry with the next batch
    console.warn('Isla: gather batch was not saved', error)
  }
}

export function flush(): Promise<void> {
  clearTimeout(timer)
  timer = undefined
  // one write at a time, so a purchase never overtakes the drops that pay for it
  writing = writing.then(writeBatch)
  return writing
}

export function gather(resource: Resource, amount: number): void {
  pending = { ...pending, [resource]: pending[resource] + amount }
  state = {
    ...state,
    inventory: { ...state.inventory, [resource]: state.inventory[resource] + amount * yieldMultiplier() },
  }
  listeners.forEach((fn) => fn())
  timer ??= setTimeout(() => void flush(), FLUSH_MS)
}

/** Writes pending drops first so a purchase can spend what the HUD shows. */
export async function dispatch(action: Action): Promise<boolean> {
  await flush()
  try {
    const next = await store.apply(action)
    if (next) set(next)
    return next !== null
  } catch (error) {
    console.warn('Isla: could not reach the island', error)
    return false
  }
}

export function setAvatar(change: Partial<AvatarLook>): Promise<boolean> {
  // shown at once, so a second quick change builds on the first instead of undoing it
  state = { ...state, avatar: { ...state.avatar, ...change } }
  listeners.forEach((fn) => fn())
  return dispatch({ type: 'avatar', avatar: state.avatar })
}

export const getIslaState = (): SaveData => state

// Do not lose the last batch when the tab is closed or backgrounded
window.addEventListener('pagehide', () => void flush())
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void flush()
})

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export const useIslaStore = (): SaveData => useSyncExternalStore(subscribe, getIslaState)
