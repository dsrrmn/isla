import assert from 'node:assert/strict'
import { test } from 'node:test'
import { phaseAt } from './lighting.ts'

test('light follows the local hour', () => {
  const at = [0, 5, 6, 16, 17, 18, 19, 23].map(phaseAt)
  assert.deepEqual(at, ['night', 'night', 'day', 'day', 'golden', 'golden', 'night', 'night'])
})
