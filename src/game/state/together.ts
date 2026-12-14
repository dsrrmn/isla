/**
 * Together Mode over Supabase Realtime: presence, the partner's pose, emotes, pings, the server
 * heartbeat and the geode timer. `live` is plain mutable data the canvas reads every frame.
 * Offline all of it is inert, except that emotes and pings still show on this device.
 */
import { GRID } from '../config/mapLayout.ts'
import { getScene, subscribeScene, type Scene } from './scene.ts'
import { online, supabase } from './storageAdapter.ts'
import { dispatch, getIslaState } from './useIslaStore.ts'

export const EMOTES = ['emote_heart', 'emote_wave', 'emote_alert', 'emote_fish'] as const
export type Emote = (typeof EMOTES)[number]

const HEARTBEAT_MS = 20_000
// the partner is eased between updates; slower keeps the Realtime message quota comfortable
const POSE_MS = 250
const KEEPALIVE_MS = 2000

export interface Pose {
  x: number
  y: number
  facing: 1 | -1
  /** counts up on every swing, so the partner's screen can replay it */
  swings: number
  node: { x: number; y: number } | null
  /** x and y are island tiles or cabin room tiles depending on this */
  scene: Scene
}

export const live = {
  partnerId: null as string | null,
  pose: null as Pose | null,
  emotes: {} as { me?: { name: Emote; at: number }; partner?: { name: Emote; at: number } },
  ping: null as { x: number; y: number; at: number } | null,
  /** where the partner is, from presence */
  partnerScene: 'island' as Scene,
}

const listeners = new Set<() => void>()
export const subscribePartner = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export const getPartnerId = () => live.partnerId
export const getPartnerScene = () => live.partnerScene

let send: (event: string, payload: object) => void = () => {}
let sent = ''
let sentAt = 0

export function sendPose(pose: Pose): void {
  const now = performance.now()
  const next = JSON.stringify(pose)
  if (now - sentAt < (next === sent ? KEEPALIVE_MS : POSE_MS)) return
  sent = next
  sentAt = now
  send('pose', pose)
}

export function sendEmote(name: Emote): void {
  live.emotes.me = { name, at: performance.now() }
  send('emote', { name })
}

export function sendPing(x: number, y: number): void {
  live.ping = { x, y, at: performance.now() }
  send('ping', { x, y })
}

const onMap = (v: unknown) => typeof v === 'number' && v >= 0 && v < GRID

/** Call once, after connect(). Does nothing in the local sandbox. */
export async function startTogether(): Promise<void> {
  const shared = getIslaState().shared
  if (!supabase || !online || !shared) return
  const { heartbeat } = online
  const { islandId, me, playerIds } = shared
  const partner = playerIds.find((id) => id !== me)!

  // private: the policies in 001_init.sql let only the two members join
  await supabase.realtime.setAuth()
  const channel = supabase.channel(`island:${islandId}`, {
    config: { private: true, presence: { key: me }, broadcast: { self: false } },
  })
  let joined = false
  send = (event, payload) => {
    if (joined && live.partnerId) void channel.send({ type: 'broadcast', event, payload })
  }

  const visible = () => document.visibilityState === 'visible'
  const appear = () => {
    if (!visible()) return
    void channel.track({ scene: getScene() })
    void heartbeat(true)
  }
  subscribeScene(() => {
    if (joined && visible()) void channel.track({ scene: getScene() })
    sent = '' // the partner needs the new position straight away
    sentAt = 0
  })

  channel
    .on('presence', { event: 'sync' }, () => {
      const metas = channel.presenceState<{ scene?: string }>()[partner]
      const here = metas ? partner : null
      // several entries linger during a reconnect or a re-track: the last is the newest
      const scene: Scene = metas?.at(-1)?.scene === 'cabin' ? 'cabin' : 'island'
      if (here === live.partnerId && scene === live.partnerScene) return
      const arrived = here !== live.partnerId
      live.partnerId = here
      live.partnerScene = scene
      if (!here) live.pose = null
      if (arrived) {
        sent = '' // a newcomer needs our pose straight away
        sentAt = 0
      }
      listeners.forEach((fn) => fn())
      if (arrived && visible()) void heartbeat(true)
    })
    .on('broadcast', { event: 'pose' }, ({ payload }) => {
      if (onMap(payload.x) && onMap(payload.y) && (payload.scene === 'island' || payload.scene === 'cabin')) {
        live.pose = payload as Pose
      }
    })
    .on('broadcast', { event: 'emote' }, ({ payload }) => {
      if (EMOTES.includes(payload.name)) {
        live.emotes.partner = { name: payload.name, at: performance.now() }
      }
    })
    .on('broadcast', { event: 'ping' }, ({ payload }) => {
      if (onMap(payload.x) && onMap(payload.y)) {
        live.ping = { x: payload.x, y: payload.y, at: performance.now() }
      }
    })
    .subscribe((status) => {
      joined = status === 'SUBSCRIBED'
      if (joined) appear()
      if (status === 'CHANNEL_ERROR') console.warn('Isla: Together channel was refused')
    })

  document.addEventListener('visibilitychange', () => {
    if (visible()) return appear()
    void channel.untrack()
    void heartbeat(false)
  })
  setInterval(() => visible() && void heartbeat(true), HEARTBEAT_MS)

  // one of the two clients asks for geodes; the server checks the timing again
  let asked = 0
  setInterval(() => {
    const now = Date.now()
    const state = getIslaState().shared!
    if (me !== playerIds[0] || !live.partnerId || !state.together || !visible()) return
    if (!state.nextEventAt || now < state.nextEventAt || now - asked < 30_000) return
    if (state.event && now < state.event.expiresAt) return
    asked = now
    void dispatch({ type: 'geodeStart', dev: false })
  }, 3000)
}
