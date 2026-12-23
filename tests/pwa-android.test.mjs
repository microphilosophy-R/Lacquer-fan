import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

function readPngInfo(path) {
  const buf = readFileSync(path)
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  assert.deepEqual(
    Array.from(buf.subarray(0, 8)),
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    `${path} must start with PNG signature`
  )
  const chunkType = buf.subarray(12, 16).toString('ascii')
  assert.equal(chunkType, 'IHDR', `${path} must begin with IHDR chunk`)
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf.readUInt8(24),
    colorType: buf.readUInt8(25)
  }
}

test('web app manifest is scoped relative to app root for standalone install', () => {
  const manifest = JSON.parse(readFileSync('pwa/manifest.webmanifest', 'utf8'))
  assert.equal(manifest.id, './')
  assert.equal(manifest.start_url, './')
  assert.equal(manifest.scope, './')
  assert.equal(manifest.display, 'standalone')
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3)
  assert.ok(manifest.icons.some(icon => icon.sizes === '192x192' && icon.type === 'image/png'))
  assert.ok(manifest.icons.some(icon => icon.sizes === '512x512' && icon.type === 'image/png'))
  assert.ok(manifest.icons.some(icon => icon.sizes === '512x512' && icon.purpose === 'maskable'))
})

test('PWA and default web icons are opaque RGB PNGs produced from the studio engine', () => {
  for (const [path, size] of [
    ['pwa/icon-180.png', 180],
    ['pwa/icon-192.png', 192],
    ['pwa/icon-512.png', 512],
    ['public/app-icon.png', 192]
  ]) {
    const info = readPngInfo(path)
    assert.equal(info.width, size)
    assert.equal(info.height, size)
    assert.equal(info.bitDepth, 8)
    assert.equal(info.colorType, 2, `${path} must be opaque RGB (no alpha) for iOS`)
  }
})

test('Android adaptive icon foreground is a 432x432 RGBA PNG', () => {
  const info = readPngInfo('android/app/src/main/res/drawable-nodpi/ic_launcher_fan.png')
  assert.equal(info.width, 432)
  assert.equal(info.height, 432)
  assert.equal(info.bitDepth, 8)
  assert.equal(info.colorType, 6, 'Android adaptive foreground must be RGBA')
})

test('Android host and web bridge agree on origin, package, and message contracts', () => {
  const androidManifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8')
  const mainActivity = readFileSync('android/app/src/main/java/com/lacquerfan/studio/MainActivity.java', 'utf8')
  const artwork = readFileSync('android/app/src/main/java/com/lacquerfan/studio/Artwork.java', 'utf8')
  const bridge = readFileSync('src/android.ts', 'utf8')

  assert.match(androidManifest, /package="com\.lacquerfan\.studio"/)
  assert.doesNotMatch(androidManifest, /<uses-permission/)
  assert.match(mainActivity, /https:\/\/appassets\.androidplatform\.net/)
  assert.match(bridge, /https:\/\/appassets\.androidplatform\.net/)

  for (const token of ['lacquer-export', 'lacquer-back', 'lacquerStudioReady', 'pin:', 'pinned']) {
    assert.ok(mainActivity.includes(token), `MainActivity.java missing ${token}`)
    assert.ok(bridge.includes(token), `src/android.ts missing ${token}`)
  }

  assert.match(mainActivity, /ShortcutManager/)
  assert.match(artwork, /Pictures\/Lacquer Fan|DIRECTORY_PICTURES \+ "\/Lacquer Fan"/)
})
