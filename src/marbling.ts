import {
  OP_COMB,
  OP_DIP,
  OP_DROP,
  OP_TINE,
  OP_VORTEX,
  OP_WAVE,
  PIGMENTS,
  hexToRgbNorm,
  type MarblingOp,
  type Pigment,
  type PresetId
} from './model.ts'
import { getDipProgressNorm, invMapWaterToFanNorm, sdfFan } from './geometry.ts'

export function createDropOp(nx: number, ny: number, rNorm: number, pigment: Pigment, seed: number): MarblingOp {
  const [r, g, b] = hexToRgbNorm(pigment.hex)
  const signedSeed = pigment.metallic ? -Math.abs(seed) : Math.abs(seed)
  return {
    r0: [OP_DROP, nx, ny, rNorm],
    r1: [r, g, b, signedSeed]
  }
}

export function createTineOp(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  lambda = 0.085,
  sigmaPara = 0.12,
  gain = 0.95
): MarblingOp {
  return {
    r0: [OP_TINE, ax, ay, bx],
    r1: [by, lambda, sigmaPara, gain]
  }
}

export function createCombOp(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  spacing = 0.13,
  lambda = 0.048,
  gain = 0.96
): MarblingOp {
  return {
    r0: [OP_COMB, ax, ay, bx],
    r1: [by, spacing, lambda, gain]
  }
}

export function createVortexOp(
  cx: number,
  cy: number,
  peakAngle: number,
  coreR = 0.13,
  cutoffR = 0.42
): MarblingOp {
  return {
    r0: [OP_VORTEX, cx, cy, coreR],
    r1: [peakAngle, cutoffR, 0, 0]
  }
}

export function createWaveOp(angleRad: number, amplitude: number, kWave = 14.0, phase = 0): MarblingOp {
  return {
    r0: [OP_WAVE, Math.cos(angleRad), Math.sin(angleRad), amplitude],
    r1: [kWave, phase, 0, 0]
  }
}

export function createDipOp(shapeId: number, styleId: number, depthRatio: number, scanProgress = 0): MarblingOp {
  return {
    r0: [OP_DIP, shapeId, styleId, depthRatio],
    r1: [scanProgress, 0, 0, 0]
  }
}

// Pure CPU backward homeomorphism tracer (fallback renderer + deterministic unit test oracle).
export function traceWaterCPU(
  startX: number,
  startY: number,
  opList: readonly MarblingOp[],
  count = opList.length
): [number, number, number, number] {
  let px = startX
  let py = startY
  let film = 1

  for (let i = Math.min(count, opList.length) - 1; i >= 0; i--) {
    const op = opList[i]
    const kind = op.r0[0]

    if (kind === OP_DROP) {
      const cx = op.r0[1]
      const cy = op.r0[2]
      const rBase = op.r0[3]
      const dx = px - cx
      const dy = py - cy
      const d2 = dx * dx + dy * dy
      const d = Math.sqrt(d2)
      const ang = Math.atan2(dy, dx)
      const seed = Math.abs(op.r1[3])
      const rLocal = rBase * (1 + 0.028 * Math.sin(3 * ang + seed) + 0.015 * Math.cos(5 * ang - 1.7 * seed))
      if (d <= rLocal) {
        return [op.r1[0], op.r1[1], op.r1[2], film]
      }
      const scale = Math.sqrt(Math.max(0, 1 - (rLocal * rLocal) / Math.max(d2, 1e-8)))
      px = cx + dx * scale
      py = cy + dy * scale
    } else if (kind === OP_TINE) {
      const ax = op.r0[1]
      const ay = op.r0[2]
      const bx = op.r0[3]
      const by = op.r1[0]
      const sx = bx - ax
      const sy = by - ay
      const z = Math.hypot(sx, sy)
      if (z < 1e-5) continue
      const mx = sx / z
      const my = sy / z
      const nx = -my
      const ny = mx
      const midx = (ax + bx) * 0.5
      const midy = (ay + by) * 0.5
      const lam = op.r1[1]
      const sig = op.r1[2]
      const gain = op.r1[3]

      const rel1x = px - midx
      const rel1y = py - midy
      const over1 = Math.max(0, Math.abs(rel1x * mx + rel1y * my) - 0.5 * z)
      const w1 = Math.pow(2, -Math.abs(rel1x * nx + rel1y * ny) / lam) * Math.exp(-(over1 * over1) / (2 * sig * sig))
      const pMidx = px - mx * (z * gain * w1 * 0.5)
      const pMidy = py - my * (z * gain * w1 * 0.5)

      const rel2x = pMidx - midx
      const rel2y = pMidy - midy
      const over2 = Math.max(0, Math.abs(rel2x * mx + rel2y * my) - 0.5 * z)
      const w2 = Math.pow(2, -Math.abs(rel2x * nx + rel2y * ny) / lam) * Math.exp(-(over2 * over2) / (2 * sig * sig))
      px -= mx * (z * gain * w2)
      py -= my * (z * gain * w2)
    } else if (kind === OP_COMB) {
      const ax = op.r0[1]
      const ay = op.r0[2]
      const bx = op.r0[3]
      const by = op.r1[0]
      const sx = bx - ax
      const sy = by - ay
      const z = Math.hypot(sx, sy)
      if (z < 1e-5) continue
      const mx = sx / z
      const my = sy / z
      const nx = -my
      const ny = mx
      const midx = (ax + bx) * 0.5
      const midy = (ay + by) * 0.5
      const spacing = op.r1[1]
      const lam = op.r1[2]
      const gain = op.r1[3]
      const sig = 0.24

      const rel1x = px - midx
      const rel1y = py - midy
      const dp1 = rel1x * nx + rel1y * ny
      const over1 = Math.max(0, Math.abs(rel1x * mx + rel1y * my) - 0.5 * z)
      const para1 = Math.exp(-(over1 * over1) / (2 * sig * sig))
      let wc1 = 0
      for (let t = -2; t <= 2; t++) wc1 += Math.pow(2, -Math.abs(dp1 - t * spacing) / lam)
      const w1 = Math.min(1.25, wc1) * para1
      const pMidx = px - mx * (z * gain * w1 * 0.5)
      const pMidy = py - my * (z * gain * w1 * 0.5)

      const rel2x = pMidx - midx
      const rel2y = pMidy - midy
      const dp2 = rel2x * nx + rel2y * ny
      const over2 = Math.max(0, Math.abs(rel2x * mx + rel2y * my) - 0.5 * z)
      const para2 = Math.exp(-(over2 * over2) / (2 * sig * sig))
      let wc2 = 0
      for (let t = -2; t <= 2; t++) wc2 += Math.pow(2, -Math.abs(dp2 - t * spacing) / lam)
      const w2 = Math.min(1.25, wc2) * para2
      px -= mx * (z * gain * w2)
      py -= my * (z * gain * w2)
    } else if (kind === OP_VORTEX) {
      const cx = op.r0[1]
      const cy = op.r0[2]
      const coreR = op.r0[3]
      const peakAngle = op.r1[0]
      const cutoffR = op.r1[1]
      const dx = px - cx
      const dy = py - cy
      const r2 = dx * dx + dy * dy
      const u = r2 / (coreR * coreR)
      const oseen = u < 1e-4 ? 1 - 0.5 * u : (1 - Math.exp(-u)) / u
      const theta = -peakAngle * oseen * Math.exp(-r2 / (cutoffR * cutoffR))
      const cs = Math.cos(theta)
      const sn = Math.sin(theta)
      px = cx + dx * cs - dy * sn
      py = cy + dx * sn + dy * cs
    } else if (kind === OP_WAVE) {
      const cs = op.r0[1]
      const sn = op.r0[2]
      const amp = op.r0[3]
      const kWave = op.r1[0]
      const phase = op.r1[1]
      let u = px * cs + py * sn
      const v = -px * sn + py * cs
      u -= amp * Math.sin(kWave * v + phase)
      px = u * cs - v * sn
      py = u * sn + v * cs
    } else if (kind === OP_DIP) {
      const shapeId = op.r0[1]
      const styleId = op.r0[2]
      const depthRatio = op.r0[3]
      const scanProg = op.r1[0]
      const [fx, fy] = invMapWaterToFanNorm(px, py, shapeId, styleId)
      if (sdfFan(fx, fy, shapeId) <= 0 && getDipProgressNorm(fx, fy, shapeId, styleId) <= scanProg * depthRatio) {
        film *= 0.14
      }
    }
  }

  return [0, 0, 0, 0]
}

function pigmentById(id: string): Pigment {
  return PIGMENTS.find(p => p.id === id) ?? PIGMENTS[0]
}

export function buildPresetOps(name: PresetId): MarblingOp[] {
  if (name === 'landscape') {
    return [
      createDropOp(0.0, 0.0, 0.62, pigmentById('azurite'), 1.1),
      createDropOp(-0.24, -0.14, 0.37, pigmentById('malachite'), 2.2),
      createDropOp(0.24, 0.14, 0.34, pigmentById('indigo'), 3.3),
      createDropOp(-0.02, 0.04, 0.25, pigmentById('moonwhite'), 4.4),
      createDropOp(-0.12, -0.02, 0.19, pigmentById('gamboge'), 5.5),
      createDropOp(0.2, -0.17, 0.17, pigmentById('goldleaf'), 6.6),
      createDropOp(-0.32, 0.2, 0.2, pigmentById('azurite'), 7.7),
      createDropOp(0.11, 0.24, 0.15, pigmentById('malachite'), 8.8),
      createDropOp(-0.06, -0.1, 0.11, pigmentById('goldleaf'), 9.9),
      createCombOp(-0.62, -0.18, 0.62, -0.06, 0.14, 0.052, 0.86),
      createCombOp(0.62, 0.14, -0.62, 0.26, 0.14, 0.052, 0.8),
      createTineOp(-0.46, 0.28, 0.06, -0.26, 0.09, 0.14, 0.9),
      createTineOp(0.06, -0.26, 0.48, 0.16, 0.085, 0.14, 0.85),
      createVortexOp(-0.18, -0.08, 1.85, 0.14, 0.46),
      createVortexOp(0.26, 0.12, -1.35, 0.12, 0.38)
    ]
  }

  if (name === 'sunset') {
    return [
      createDropOp(0.0, 0.0, 0.6, pigmentById('indigo'), 1.4),
      createDropOp(0.0, -0.06, 0.42, pigmentById('carmine'), 2.6),
      createDropOp(-0.08, 0.0, 0.32, pigmentById('cinnabar'), 3.8),
      createDropOp(0.06, -0.08, 0.23, pigmentById('gamboge'), 4.9),
      createDropOp(-0.02, -0.02, 0.14, pigmentById('goldleaf'), 5.2),
      createDropOp(-0.28, 0.12, 0.18, pigmentById('cinnabar'), 6.4),
      createDropOp(0.28, 0.18, 0.17, pigmentById('moonwhite'), 7.1),
      createDropOp(0.04, -0.28, 0.16, pigmentById('gamboge'), 8.3),
      createWaveOp(0.22, 0.065, 11.0, 0.4),
      createTineOp(-0.62, 0.22, 0.62, -0.28, 0.1, 0.16, 0.92),
      createCombOp(-0.56, -0.04, 0.56, 0.08, 0.13, 0.048, 0.85),
      createVortexOp(0.18, -0.18, -2.0, 0.14, 0.44)
    ]
  }

  if (name === 'ink') {
    return [
      createDropOp(0.0, 0.0, 0.62, pigmentById('moonwhite'), 2.1),
      createDropOp(-0.12, -0.08, 0.4, pigmentById('soot'), 3.4),
      createDropOp(0.14, 0.1, 0.34, pigmentById('moonwhite'), 4.7),
      createDropOp(0.06, -0.14, 0.24, pigmentById('indigo'), 5.1),
      createDropOp(-0.18, 0.15, 0.21, pigmentById('soot'), 6.3),
      createDropOp(0.24, -0.2, 0.19, pigmentById('azurite'), 7.2),
      createDropOp(-0.04, 0.02, 0.16, pigmentById('moonwhite'), 8.4),
      createDropOp(-0.3, -0.15, 0.14, pigmentById('soot'), 9.1),
      createVortexOp(0.0, 0.0, 2.2, 0.18, 0.58),
      createWaveOp(-0.35, 0.055, 13.0, 0.9),
      createCombOp(-0.55, 0.22, 0.55, -0.18, 0.13, 0.046, 0.8)
    ]
  }

  return [
    createDropOp(0.0, 0.0, 0.58, pigmentById('moonwhite'), 0.9),
    createDropOp(0.0, 0.0, 0.45, pigmentById('indigo'), 1.8),
    createDropOp(0.0, 0.0, 0.34, pigmentById('moonwhite'), 2.7),
    createDropOp(0.0, 0.0, 0.24, pigmentById('azurite'), 3.6),
    createDropOp(0.0, 0.0, 0.16, pigmentById('moonwhite'), 4.5),
    createDropOp(0.0, 0.0, 0.095, pigmentById('indigo'), 5.4),
    createDropOp(-0.3, -0.22, 0.14, pigmentById('azurite'), 6.1),
    createDropOp(0.3, 0.22, 0.14, pigmentById('indigo'), 7.3),
    createDropOp(0.28, -0.22, 0.11, pigmentById('azurite'), 8.2),
    createDropOp(-0.28, 0.22, 0.11, pigmentById('moonwhite'), 9.4),
    createVortexOp(0.0, 0.0, 2.5, 0.2, 0.62),
    createVortexOp(-0.3, -0.22, -2.2, 0.1, 0.3),
    createVortexOp(0.3, 0.22, -2.2, 0.1, 0.3),
    createVortexOp(0.28, -0.22, 2.1, 0.09, 0.28),
    createVortexOp(-0.28, 0.22, 2.1, 0.09, 0.28)
  ]
}
