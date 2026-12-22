import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BEGONIA_CONTOUR,
  FAN_BOUNDS,
  invMapWaterToFanNorm,
  mapFanToWaterNorm,
  sdfBegonia,
  sdfFan,
  sdfFold,
  sdfRound
} from '../src/geometry.ts'

test('fan SDFs classify interior and exterior points accurately', () => {
  assert.ok(sdfRound(0, -0.125) < -0.5)
  assert.ok(sdfRound(0.95, 0.95) > 0.5)

  assert.ok(sdfFold(0, -0.2) < 0)
  assert.ok(sdfFold(0, 0.74) > 0.4)

  assert.ok(sdfBegonia(0, -0.125) < -0.25)
  assert.ok(sdfBegonia(0.9, -0.9) > 0.3)

  for (let shapeId = 0; shapeId < 3; shapeId++) {
    assert.ok(sdfFan(0, -0.125, shapeId) < 0)
    assert.ok(FAN_BOUNDS[shapeId].yMax > FAN_BOUNDS[shapeId].yMin)
    assert.ok(FAN_BOUNDS[shapeId].dMax > FAN_BOUNDS[shapeId].dMin)
  }
})

test('begonia polar contour lies directly on the zero-level SDF', () => {
  assert.equal(BEGONIA_CONTOUR.length, 240)
  for (const [x, y] of BEGONIA_CONTOUR) {
    assert.ok(Math.abs(sdfBegonia(x, y)) < 1e-4, `Expected SDF near 0 at (${x}, ${y})`)
  }
})

test('hydrographic dip mapping round-trips cleanly across all shapes and styles', () => {
  const samplePoints = [
    [0, -0.15],
    [-0.25, -0.1],
    [0.22, -0.25],
    [0.12, 0.1]
  ]
  for (let shapeId = 0; shapeId < 3; shapeId++) {
    for (let styleId = 0; styleId < 4; styleId++) {
      for (const [fx, fy] of samplePoints) {
        const [wx, wy] = mapFanToWaterNorm(fx, fy, shapeId, styleId)
        const [rx, ry] = invMapWaterToFanNorm(wx, wy, shapeId, styleId)
        const err = Math.hypot(rx - fx, ry - fy)
        assert.ok(err < 1e-3, `Round-trip error ${err} too large for shape=${shapeId}, style=${styleId}`)
      }
    }
  }
})
