/** Step J tests: pixel chat sanitization/buffer and binary-heap A* cap & correctness. */
import assert from 'node:assert/strict'
import test from 'node:test'
import { findPathAStar } from '../engine/pathfinding.ts'
import {
  appendChatMessage,
  CHAT_MAX_LEN,
  CHAT_MAX_MESSAGES,
  cleanChat,
  getChatMessages,
  hydrateChat,
} from './chat.ts'

test('cleanChat strips emojis, collapses whitespace, and caps at 200 chars', () => {
  assert.equal(cleanChat('  hello   world  '), 'hello world')
  assert.equal(cleanChat('nice \u{1F600} catch \u{2764}\u{FE0F}'), 'nice catch')
  const long = 'a'.repeat(CHAT_MAX_LEN + 50)
  assert.equal(cleanChat(long).length, CHAT_MAX_LEN)
})

test('appendChatMessage deduplicates ids and caps buffer size', () => {
  hydrateChat([])
  const ok1 = appendChatMessage({
    id: 'm1',
    senderId: 'p1',
    senderName: 'Alex',
    message: 'Hi!',
    isSystem: false,
    at: 1000,
  })
  const dup = appendChatMessage({
    id: 'm1',
    senderId: 'p1',
    senderName: 'Alex',
    message: 'Duplicate',
    isSystem: false,
    at: 1001,
  })
  assert.equal(ok1, true)
  assert.equal(dup, false)
  assert.equal(getChatMessages().length, 1)

  for (let i = 0; i < CHAT_MAX_MESSAGES + 10; i++) {
    appendChatMessage({
      id: `bulk-${i}`,
      senderId: 'p1',
      senderName: 'Alex',
      message: `msg ${i}`,
      isSystem: false,
      at: 2000 + i,
    })
  }
  assert.equal(getChatMessages().length, CHAT_MAX_MESSAGES)
})

test('binary-heap A* finds shortest path, returns null when blocked or over cap', () => {
  const blocked = new Set(['1,0', '1,1', '1,2'])
  const canWalk = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < 5 && y < 5 && !blocked.has(`${x},${y}`)
  const path = findPathAStar({ x: 0, y: 0 }, (p) => p.x === 2 && p.y === 0, canWalk, { x: 2, y: 0 })
  assert.ok(path && path.length > 0)
  assert.equal(path!.at(-1)!.x, 2)
  assert.equal(path!.at(-1)!.y, 0)
  assert.ok(path!.every((p) => canWalk(p.x, p.y)))

  // Completely walled off goal
  const walled = findPathAStar({ x: 0, y: 0 }, (p) => p.x === 4 && p.y === 4, () => false, { x: 4, y: 4 })
  assert.equal(walled, null)

  // Expansion cap stops early without looping
  const capped = findPathAStar(
    { x: 0, y: 0 },
    (p) => p.x === 60 && p.y === 60,
    (x, y) => x >= 0 && y >= 0 && x < 64 && y < 64,
    { x: 60, y: 60 },
    10,
  )
  assert.equal(capped, null)
})
