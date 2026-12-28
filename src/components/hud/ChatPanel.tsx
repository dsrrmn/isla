/**
 * Step J two-player pixel chat widget (zero emojis, locked 20-color palette).
 * - Desktop: collapsible chat box anchored bottom-left with feed, avatar-tinted names,
 *   timestamps, and Enter-to-send input (max 200 chars).
 * - Mobile Portrait & Landscape: compact pixel speech-bubble button with unread badge
 *   opening a non-blocking slide-up/side drawer without breaking 100dvh.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { getAtlas } from '../../assets/atlas.ts'
import {
  AVATAR_NAME_HEX,
  CHAT_MAX_LEN,
  ensureLocalChatLoaded,
  formatChatTime,
  getChatMessages,
  subscribeChat,
  subscribeIncomingChat,
} from '../../game/state/chat.ts'
import { sendPlayerChat } from '../../game/state/storageAdapter.ts'
import { sendChatBroadcast } from '../../game/state/together.ts'
import { useIslaStore } from '../../game/state/useIslaStore.ts'
import { PixelButton } from './ui.tsx'

export function ChatPanel() {
  const save = useIslaStore()
  const { uiIcons } = getAtlas()
  const messages = useSyncExternalStore(subscribeChat, getChatMessages)
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [draft, setDraft] = useState('')
  const openRef = useRef(open)
  openRef.current = open
  const feedRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    ensureLocalChatLoaded()
  }, [])

  useEffect(() => {
    return subscribeIncomingChat((msg) => {
      if (!openRef.current && !msg.isSystem) setUnread((n) => Math.min(99, n + 1))
    })
  }, [])

  useEffect(() => {
    if (open) {
      setUnread(0)
      const el = feedRef.current
      if (el) el.scrollTop = el.scrollHeight
    }
  }, [open, messages.length])

  const me = save.shared?.me ?? null
  const myProfile = save.shared?.players.find((p) => p.id === me)
  const myName = myProfile?.name || 'Islander'
  const myTint = save.avatar.tint

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const text = draft.trim()
    if (!text) return
    setDraft('')
    const sent = await sendPlayerChat(text, myName, myTint, me)
    if (sent) sendChatBroadcast(sent)
  }

  const stop = (e: React.SyntheticEvent) => e.stopPropagation()

  return (
    <div
      className="pointer-events-auto absolute bottom-16 left-1.5 z-20 flex flex-col items-start gap-1 desk:bottom-16 desk:left-1.5"
      onPointerDown={stop}
      onPointerMove={stop}
      onPointerUp={stop}
      onWheel={stop}
      data-chat-panel
    >
      {open && (
        <section
          className="frame frame-panel flex w-[min(17.5rem,calc(100vw-1rem))] max-h-[min(16rem,55dvh)] flex-col text-xs text-ink desk:w-72 desk:max-h-64"
          aria-label="Island chat"
        >
          <div className="mb-1 flex items-center justify-between border-b-2 border-bark/40 pb-1">
            <span className="font-title text-[10px]">Chat</span>
            <PixelButton className="min-h-8 min-w-8 px-1.5 py-0 text-[10px]" onClick={() => setOpen(false)}>
              Hide
            </PixelButton>
          </div>
          <div
            ref={feedRef}
            className="min-h-20 flex-1 overflow-y-auto overscroll-contain pr-0.5 leading-snug"
            data-chat-feed
          >
            {messages.length === 0 ? (
              <p className="m-0 py-2 opacity-75">No messages yet. Say hello to your partner.</p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`mb-1 break-words ${m.isSystem ? 'italic opacity-80' : ''}`}
                >
                  <span className="mr-1 text-[10px] opacity-65">{formatChatTime(m.at)}</span>
                  {m.isSystem ? (
                    <span>{m.message}</span>
                  ) : (
                    <>
                      <span
                        className="mr-1 font-bold"
                        style={{ color: AVATAR_NAME_HEX[m.senderTint ?? 'coral'] }}
                      >
                        {m.senderName}:
                      </span>
                      <span>{m.message}</span>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
          <form className="mt-1 flex items-center gap-1 border-t-2 border-bark/40 pt-1" onSubmit={(e) => void onSubmit(e)}>
            <input
              type="text"
              className="min-h-11 min-w-0 flex-1 border-2 border-ink bg-foam px-1.5 text-xs text-ink"
              maxLength={CHAT_MAX_LEN}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Write a message..."
              aria-label="Chat message"
            />
            <PixelButton active type="submit" disabled={!draft.trim()} className="min-h-11 px-2 text-[11px]">
              Send
            </PixelButton>
          </form>
        </section>
      )}
      <button
        type="button"
        className={`frame ${open ? 'frame-active' : 'frame-button'} relative flex min-h-11 min-w-11 cursor-pointer items-center gap-1 px-1.5 text-xs text-ink`}
        aria-expanded={open}
        aria-label={open ? 'Hide chat' : `Open chat${unread ? `, ${unread} unread` : ''}`}
        onClick={() => setOpen((v) => !v)}
        data-chat-toggle
      >
        <img className="pixelated" src={uiIcons.icon_chat.url} width={22} height={22} alt="" />
        <span className="hidden desk:inline">Chat</span>
        {unread > 0 && !open && (
          <span
            className="absolute -top-1.5 -right-1.5 min-w-5 border-2 border-ink bg-coral px-1 text-center text-[10px] font-bold leading-tight text-foam"
            data-chat-unread={unread}
          >
            {unread}
          </span>
        )}
      </button>
    </div>
  )
}
