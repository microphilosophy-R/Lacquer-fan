import assert from 'node:assert/strict'
import test from 'node:test'
import { MESSAGES } from '../src/language.ts'
import { PIGMENTS } from '../src/model.ts'

test('zh and en message dictionaries share identical key sets', () => {
  const zhKeys = Object.keys(MESSAGES.zh).sort()
  const enKeys = Object.keys(MESSAGES.en).sort()
  assert.deepEqual(enKeys, zhKeys)
})

test('every mineral pigment provides non-empty localized names and notes', () => {
  for (const p of PIGMENTS) {
    assert.ok(p.name.trim().length > 0)
    assert.ok(p.enName.trim().length > 0)
    assert.ok(p.note.trim().length > 0)
    assert.ok(p.enNote.trim().length > 0)
    assert.match(p.hex, /^#[0-9A-Fa-f]{6}$/)
  }
})
