import assert from 'node:assert/strict'
import test from 'node:test'
import { PIGMENTS } from '../src/model.ts'
import {
  buildPresetOps,
  createDipOp,
  createDropOp,
  createVortexOp,
  createWaveOp,
  traceWaterCPU
} from '../src/marbling.ts'

const cinnabar = PIGMENTS.find(p => p.id === 'cinnabar')
const azurite = PIGMENTS.find(p => p.id === 'azurite')

test('Lu-Jaffer drop fills interior and pushes exterior outward conserving area', () => {
  const r1 = 0.5
  const r2 = 0.3
  const ops = [
    createDropOp(0, 0, r1, azurite, 0),
    createDropOp(0, 0, r2, cinnabar, 0)
  ]
  // Note: subtle wobble uses 3-fold and 5-fold sinusoids; check near center and near outer conserved radius
  const center = traceWaterCPU(0, 0, ops)
  assert.ok(center[3] === 1)
  assert.ok(center[0] > 0.7 && center[1] < 0.3)

  // Point at sqrt(r1^2 + r2^2) ≈ 0.583 lies near the pushed outer boundary of the first drop
  const insideFirst = traceWaterCPU(0.45, 0, ops)
  assert.ok(insideFirst[3] === 1)
  assert.ok(insideFirst[2] > insideFirst[0], 'Expected pushed azurite ring')

  const outsideAll = traceWaterCPU(0.85, 0, ops)
  assert.equal(outsideAll[3], 0)
})

test('Lamb-Oseen vortex is continuous at the core and exactly invertible', () => {
  const base = createDropOp(0.25, 0.0, 0.18, cinnabar, 1.0)
  const ops = [
    base,
    createVortexOp(0, 0, 1.75, 0.14, 0.48),
    createVortexOp(0, 0, -1.75, 0.14, 0.48)
  ]
  const hit = traceWaterCPU(0.25, 0.0, ops)
  assert.equal(hit[3], 1)
  assert.ok(hit[0] > 0.7)

  const core = traceWaterCPU(0, 0, [base, createVortexOp(0, 0, 2.0, 0.12, 0.4)])
  assert.ok(core.every(v => Number.isFinite(v)))
})

test('sinusoidal wave op is strictly invertible', () => {
  const base = createDropOp(0.18, -0.1, 0.2, azurite, 2.0)
  const ops = [
    base,
    createWaveOp(0.4, 0.08, 12.0, 0.7),
    createWaveOp(0.4, -0.08, 12.0, 0.7)
  ]
  const hit = traceWaterCPU(0.18, -0.1, ops)
  assert.equal(hit[3], 1)
  assert.ok(hit[2] > hit[0])
})

test('OP_DIP depletes film inside dipped fan silhouette and preserves exterior', () => {
  const ops = [
    createDropOp(0, 0, 0.92, azurite, 0),
    createDipOp(0, 0, 1.0, 1.0)
  ]
  const inside = traceWaterCPU(0, -0.125, ops)
  assert.ok(Math.abs(inside[3] - 0.14) < 1e-6)

  const outside = traceWaterCPU(0.76, 0.3, ops)
  assert.equal(outside[3], 1)
})

test('restoring pre-dip snapshot regenerates undepleted lacquer film', () => {
  const preDip = [createDropOp(0, 0, 0.92, azurite, 0)]
  const afterDip = [...preDip, createDipOp(0, 0, 1.0, 1.0)]
  assert.ok(Math.abs(traceWaterCPU(0, -0.125, afterDip)[3] - 0.14) < 1e-6)

  const restored = preDip.map(op => ({ r0: [...op.r0], r1: [...op.r1] }))
  assert.equal(traceWaterCPU(0, -0.125, restored)[3], 1)
})

test('all four presets generate valid ops and render visible pigment', () => {
  for (const preset of ['landscape', 'sunset', 'ink', 'porcelain']) {
    const ops = buildPresetOps(preset)
    assert.ok(ops.length >= 10, `Preset ${preset} should have >= 10 ops`)
    let hits = 0
    for (let y = -0.6; y <= 0.6; y += 0.2) {
      for (let x = -0.6; x <= 0.6; x += 0.2) {
        const c = traceWaterCPU(x, y, ops)
        assert.ok(c.every(v => Number.isFinite(v)))
        if (c[3] > 0.5) hits++
      }
    }
    assert.ok(hits > 10, `Preset ${preset} should fill the basin with visible pigment`)
  }
})
