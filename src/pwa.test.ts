import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url))

test('manifest icons exist at their declared sizes and index.html links them', () => {
  const manifest = JSON.parse(read('public/manifest.webmanifest').toString())
  for (const icon of manifest.icons) {
    const png = read(`public${icon.src}`)
    assert.equal(png.subarray(1, 4).toString(), 'PNG')
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes)
  }
  const html = read('index.html').toString()
  assert.ok(html.includes('href="/manifest.webmanifest"'))
  assert.ok(html.includes(`content="${manifest.theme_color}"`))
})
