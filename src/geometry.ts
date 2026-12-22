import { DIAG_COS, DIAG_SIN, type FanBounds } from './model.ts'

export function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

export function sdfRound(px: number, py: number): number {
  return Math.hypot(px, py + 0.125) - 0.6953125
}

export function sdfFold(px: number, py: number): number {
  const qx = px
  const qy = py - 0.7421875
  const r = Math.hypot(qx, qy)
  const angleFromUp = Math.atan2(Math.abs(qx), -qy)
  const halfAngle = 1.19
  if (angleFromUp <= halfAngle) {
    return Math.max(r - 1.4140625, 0.515625 - r)
  }
  const cx = Math.sin(halfAngle)
  const cy = -Math.cos(halfAngle)
  const t = Math.max(0.515625, Math.min(1.4140625, Math.abs(qx) * cx + qy * cy))
  return Math.hypot(Math.abs(qx) - cx * t, qy - cy * t)
}

export function sdfBegonia(px: number, py: number): number {
  const cy = -0.125
  const dL = Math.hypot(px + 0.26, py - cy) - 0.48
  const dR = Math.hypot(px - 0.26, py - cy) - 0.48
  const dT = Math.hypot(px, py - (cy - 0.21)) - 0.45
  const dB = Math.hypot(px, py - (cy + 0.21)) - 0.45
  return smin(smin(dL, dR, 0.14), smin(dT, dB, 0.14), 0.14)
}

export function sdfFan(px: number, py: number, shapeId: number): number {
  if (shapeId === 0) return sdfRound(px, py)
  if (shapeId === 1) return sdfFold(px, py)
  return sdfBegonia(px, py)
}

// Generate polar contour points matching the WebGL2 begonia SDF to subpixel precision.
const contourPoints: Array<[number, number]> = []
let begoniaMinY = 1
let begoniaMaxY = -1
let begoniaDiagMin = Infinity
let begoniaDiagMax = -Infinity

{
  const samples = 240
  const cx = 0
  const cy = -0.125
  for (let i = 0; i < samples; i++) {
    const ang = (i / samples) * Math.PI * 2
    const dx = Math.cos(ang)
    const dy = Math.sin(ang)
    let lo = 0.2
    let hi = 1.0
    for (let it = 0; it < 20; it++) {
      const mid = (lo + hi) * 0.5
      if (sdfBegonia(cx + dx * mid, cy + dy * mid) <= 0) lo = mid
      else hi = mid
    }
    const px = cx + dx * lo
    const py = cy + dy * lo
    contourPoints.push([px, py])
    if (py < begoniaMinY) begoniaMinY = py
    if (py > begoniaMaxY) begoniaMaxY = py
    const proj = px * DIAG_SIN + py * DIAG_COS
    if (proj < begoniaDiagMin) begoniaDiagMin = proj
    if (proj > begoniaDiagMax) begoniaDiagMax = proj
  }
}

export const BEGONIA_CONTOUR: ReadonlyArray<readonly [number, number]> = contourPoints

function computeFoldBounds(): FanBounds {
  let yMin = 1
  let yMax = -1
  let dMin = Infinity
  let dMax = -Infinity
  for (let iy = -100; iy <= 100; iy++) {
    const py = iy / 100
    for (let ix = -100; ix <= 100; ix++) {
      const px = ix / 100
      if (sdfFold(px, py) <= 0) {
        if (py < yMin) yMin = py
        if (py > yMax) yMax = py
        const proj = px * DIAG_SIN + py * DIAG_COS
        if (proj < dMin) dMin = proj
        if (proj > dMax) dMax = proj
      }
    }
  }
  return { yMin, yMax, dMin, dMax }
}

export const FAN_BOUNDS: readonly [FanBounds, FanBounds, FanBounds] = [
  {
    yMin: -0.125 - 0.6953125,
    yMax: -0.125 + 0.6953125,
    dMin: -0.125 * DIAG_COS - 0.6953125,
    dMax: -0.125 * DIAG_COS + 0.6953125
  },
  computeFoldBounds(),
  {
    yMin: begoniaMinY,
    yMax: begoniaMaxY,
    dMin: begoniaDiagMin,
    dMax: begoniaDiagMax
  }
]

export function getDipProgressNorm(fx: number, fy: number, shapeId: number, styleId: number): number {
  const b = FAN_BOUNDS[shapeId]
  if (styleId === 3) {
    const s = fx * DIAG_SIN + fy * DIAG_COS
    return Math.max(0, Math.min(1, (s - b.dMin) / Math.max(1e-4, b.dMax - b.dMin)))
  }
  return Math.max(0, Math.min(1, (fy - b.yMin) / Math.max(1e-4, b.yMax - b.yMin)))
}

export function mapFanToWaterNorm(fx: number, fy: number, shapeId: number, styleId: number): [number, number] {
  const prog = getDipProgressNorm(fx, fy, shapeId, styleId)
  if (styleId === 0) {
    return [fx + 0.012 * Math.sin(prog * 3.0 * Math.PI), fy]
  }
  if (styleId === 1) {
    return [fx + 0.135 * Math.sin(prog * 5.5 * Math.PI), fy]
  }
  if (styleId === 2) {
    const a = 1.15 * prog
    const c = Math.cos(a)
    const s = Math.sin(a)
    return [fx * c - fy * s, fx * s + fy * c]
  }
  const shift = 0.025 * Math.sin(prog * 3.5 * Math.PI)
  return [fx + DIAG_COS * shift, fy - DIAG_SIN * shift]
}

export function invMapWaterToFanNorm(wx: number, wy: number, shapeId: number, styleId: number): [number, number] {
  if (styleId === 0) {
    const prog = getDipProgressNorm(wx, wy, shapeId, 0)
    return [wx - 0.012 * Math.sin(prog * 3.0 * Math.PI), wy]
  }
  if (styleId === 1) {
    const prog = getDipProgressNorm(wx, wy, shapeId, 1)
    return [wx - 0.135 * Math.sin(prog * 5.5 * Math.PI), wy]
  }
  if (styleId === 2) {
    let prog = getDipProgressNorm(wx, wy, shapeId, 2)
    let fx = wx
    let fy = wy
    for (let i = 0; i < 4; i++) {
      const a = -1.15 * prog
      const c = Math.cos(a)
      const s = Math.sin(a)
      fx = wx * c - wy * s
      fy = wx * s + wy * c
      prog = getDipProgressNorm(fx, fy, shapeId, 2)
    }
    return [fx, fy]
  }
  const prog = getDipProgressNorm(wx, wy, shapeId, 3)
  const shift = 0.025 * Math.sin(prog * 3.5 * Math.PI)
  return [wx - DIAG_COS * shift, wy + DIAG_SIN * shift]
}
