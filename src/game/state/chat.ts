/**
 * Step J two-player pixel chat & activity feed state.
 * Works offline via localStorage and online via Supabase Realtime + RPC.
 * Strictly zero emojis (stripped cleanly on send and display).
 */
import type { AvatarTint } from '../../assets/sprites/avatars.ts'

export const CHAT_MAX_LEN = 200
export const CHAT_MAX_MESSAGES = 60
const LOCAL_CHAT_KEY = 'isla.chat.v1'

export interface ChatMessage {
  id: string
  senderId: string | null
  senderName: string
  senderTint?: AvatarTint
  message: string
  isSystem: boolean
  at: number
}

// ASCII-safe regex covering pictographs, flags, modifiers, keycaps, joiners
const EMOJI =
  /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u{200D}\u{20E3}\u{FE0F}\u{E0020}-\u{E007F}]/gu

export const cleanChat = (text: string): string =>
  text.replace(EMOJI, '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX_LEN)

/** Locked-palette hex tint matching each player's avatar outfit color. */
export const AVATAR_NAME_HEX: Record<AvatarTint, string> = {
  coral: '#E86A73',
  lagoon: '#4FA4B8',
  palm: '#63AB3F',
  hibiscus: '#B55088',
}

let messages: ChatMessage[] = []
let loadedLocal = false
const listeners = new Set<() => void>()
const incomingListeners = new Set<(msg: ChatMessage) => void>()

const emit = () => listeners.forEach((fn) => fn())

function readLocal(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(LOCAL_CHAT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((m): m is ChatMessage => m && typeof m.id === 'string' && typeof m.message === 'string')
      .slice(-CHAT_MAX_MESSAGES)
  } catch {
    return []
  }
}

function writeLocal(list: ChatMessage[]): void {
  try {
    localStorage.setItem(LOCAL_CHAT_KEY, JSON.stringify(list.slice(-CHAT_MAX_MESSAGES)))
  } catch {
    // ignore storage errors
  }
}

export function ensureLocalChatLoaded(): void {
  if (loadedLocal) return
  loadedLocal = true
  if (messages.length === 0) messages = readLocal()
}

export const getChatMessages = (): ChatMessage[] => messages

export function subscribeChat(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function subscribeIncomingChat(fn: (msg: ChatMessage) => void): () => void {
  incomingListeners.add(fn)
  return () => incomingListeners.delete(fn)
}

export function hydrateChat(list: ChatMessage[], persistLocal = false): void {
  const seen = new Set<string>()
  const next: ChatMessage[] = []
  for (const m of list) {
    if (!m.id || seen.has(m.id)) continue
    seen.add(m.id)
    next.push({ ...m, message: cleanChat(m.message) })
  }
  next.sort((a, b) => a.at - b.at)
  messages = next.slice(-CHAT_MAX_MESSAGES)
  if (persistLocal) writeLocal(messages)
  emit()
}

export function appendChatMessage(
  msg: ChatMessage,
  opts?: { persistLocal?: boolean; notify?: boolean },
): boolean {
  const cleaned = cleanChat(msg.message)
  if (!cleaned) return false
  if (messages.some((m) => m.id === msg.id)) return false
  const entry: ChatMessage = { ...msg, message: cleaned }
  messages = [...messages.slice(-(CHAT_MAX_MESSAGES - 1)), entry]
  if (opts?.persistLocal) writeLocal(messages)
  emit()
  if (opts?.notify) incomingListeners.forEach((fn) => fn(entry))
  return true
}

export function formatChatTime(ms: number): string {
  const d = new Date(ms)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}
