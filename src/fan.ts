import {
  DIAG_ANGLE,
  HALF,
  SHAPE_IDS,
  SIZE,
  normToCanvas,
  sparkleHash,
  type AppState,
  type DipStyle,
  type FanShape,
  type Locale,
  type SealText
} from './model.ts'
import { BEGONIA_CONTOUR, FAN_BOUNDS } from './geometry.ts'
import { savePng } from './android.ts'

export function createPaperGrainCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = SIZE
  c.height = SIZE
  const ctx = c.getContext('2d')!

  ctx.fillStyle = '#f8f5ed'
  ctx.fillRect(0, 0, SIZE, SIZE)

  ctx.lineWidth = 1.1
  for (let i = 0; i < 880; i++) {
    const x = sparkleHash(i, 11) * SIZE
    const y = sparkleHash(i, 29) * SIZE
    const len = 14 + sparkleHash(i, 47) * 44
    const ang = sparkleHash(i, 71) * Math.PI * 2
    const alpha = 0.02 + sparkleHash(i, 97) * 0.035
    ctx.strokeStyle = i % 3 === 0 ? `rgba(196, 186, 162, ${alpha})` : `rgba(255, 253, 248, ${alpha * 1.8})`
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len)
    ctx.stroke()
  }

  for (let i = 0; i < 360; i++) {
    const x = sparkleHash(i, 131) * SIZE
    const y = sparkleHash(i, 157) * SIZE
    const r = 0.6 + sparkleHash(i, 181) * 1.4
    ctx.fillStyle = 'rgba(155, 138, 112, 0.065)'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  return c
}

export function createFanPath(ctx: CanvasRenderingContext2D, shape: FanShape): void {
  ctx.beginPath()
  if (shape === 'round') {
    ctx.arc(HALF, 448, 356, 0, Math.PI * 2)
  } else if (shape === 'fold') {
    const cx = HALF
    const cy = 892
    const halfAngle = 1.19
    const startAngle = -Math.PI / 2 - halfAngle
    const endAngle = -Math.PI / 2 + halfAngle
    ctx.arc(cx, cy, 724, startAngle, endAngle)
    ctx.arc(cx, cy, 264, endAngle, startAngle, true)
    ctx.closePath()
  } else {
    for (let i = 0; i < BEGONIA_CONTOUR.length; i++) {
      const [nx, ny] = BEGONIA_CONTOUR[i]
      const [cx, cy] = normToCanvas(nx, ny)
      if (i === 0) ctx.moveTo(cx, cy)
      else ctx.lineTo(cx, cy)
    }
    ctx.closePath()
  }
}

function drawFanHandleAndTassel(ctx: CanvasRenderingContext2D, shape: FanShape): void {
  const startY = shape === 'round' ? 792 : 768
  ctx.save()

  ctx.fillStyle = 'rgba(42, 34, 24, 0.14)'
  ctx.beginPath()
  ctx.roundRect(HALF - 8, startY + 4, 26, 192, 8)
  ctx.fill()

  const handleGrad = ctx.createLinearGradient(HALF - 12, 0, HALF + 12, 0)
  handleGrad.addColorStop(0, '#5a3f28')
  handleGrad.addColorStop(0.42, '#9a714d')
  handleGrad.addColorStop(1, '#4a321e')
  ctx.fillStyle = handleGrad
  ctx.beginPath()
  ctx.roundRect(HALF - 12, startY, 24, 184, 8)
  ctx.fill()

  ctx.fillStyle = '#c9a659'
  ctx.fillRect(HALF - 14, startY + 8, 28, 14)
  ctx.fillStyle = '#8d6c2c'
  ctx.fillRect(HALF - 14, startY + 20, 28, 4)

  const ringY = startY + 190
  ctx.strokeStyle = '#9e382e'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(HALF, ringY, 9, 0, Math.PI * 2)
  ctx.stroke()

  ctx.fillStyle = '#a8362e'
  ctx.beginPath()
  ctx.arc(HALF, ringY + 16, 6.4, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#b43e33'
  ctx.lineWidth = 2.4
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath()
    ctx.moveTo(HALF + i * 1.2, ringY + 20)
    ctx.lineTo(HALF + i * 4.2, ringY + 48)
    ctx.stroke()
  }

  ctx.restore()
}

function drawFoldFanRibs(ctx: CanvasRenderingContext2D): void {
  const cx = HALF
  const cy = 892
  const halfAngle = 1.19
  const startAngle = -Math.PI / 2 - halfAngle
  const folds = 16
  const step = (halfAngle * 2) / folds

  ctx.save()
  for (let i = 0; i <= folds; i++) {
    const a = startAngle + i * step
    const isEdge = i === 0 || i === folds
    ctx.strokeStyle = isEdge ? '#5b3f27' : '#8d6844'
    ctx.lineWidth = isEdge ? 12 : 5.2
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20)
    ctx.lineTo(cx + Math.cos(a) * 268, cy + Math.sin(a) * 268)
    ctx.stroke()
  }

  ctx.fillStyle = '#533822'
  ctx.beginPath()
  ctx.arc(cx, cy, 26, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#d3b060'
  ctx.beginPath()
  ctx.arc(cx, cy, 12, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#8b6826'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(cx, cy, 12, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

function renderSeal(ctx: CanvasRenderingContext2D, text: SealText, shape: FanShape): void {
  if (!text || text === 'none') return

  let x = 712
  let y = 608
  if (shape === 'fold') {
    x = 768
    y = 496
  } else if (shape === 'begonia') {
    x = 696
    y = 588
  }

  const size = 68
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.04)

  ctx.fillStyle = '#b9372c'
  ctx.beginPath()
  ctx.roundRect(-size / 2, -size / 2, size, size, 6)
  ctx.fill()

  ctx.strokeStyle = 'rgba(250, 245, 236, 0.78)'
  ctx.lineWidth = 2.6
  ctx.strokeRect(-size / 2 + 5.6, -size / 2 + 5.6, size - 11.2, size - 11.2)

  ctx.fillStyle = '#f8f2e8'
  ctx.font = '700 26px "Noto Serif SC", "Source Han Serif SC", "Songti SC", "PingFang SC", "Microsoft YaHei", Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const chars = Array.from(text)
  if (chars.length >= 2) {
    ctx.fillText(chars[0], 0, -13)
    ctx.fillText(chars[1], 0, 14)
  } else {
    ctx.fillText(text, 0, 0)
  }
  ctx.restore()
}

export interface RenderFanOptions {
  withBg?: boolean
  scanProgress?: number | null
  dipStyle?: DipStyle
  includeSeal?: boolean
}

export function renderFanToContext(
  ctx: CanvasRenderingContext2D,
  fanLayerCanvas: HTMLCanvasElement,
  paperGrainCanvas: HTMLCanvasElement,
  state: Pick<AppState, 'fanShape' | 'dipStyle' | 'dipDepth' | 'seal'>,
  opts: RenderFanOptions = {}
): void {
  const {
    withBg = false,
    scanProgress = null,
    dipStyle = state.dipStyle,
    includeSeal = true
  } = opts

  ctx.clearRect(0, 0, SIZE, SIZE)

  if (withBg) {
    ctx.fillStyle = '#f4f0e7'
    ctx.fillRect(0, 0, SIZE, SIZE)
  }

  ctx.save()
  ctx.shadowColor = 'rgba(38, 30, 22, 0.16)'
  ctx.shadowBlur = 36
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 18
  createFanPath(ctx, state.fanShape)
  ctx.fillStyle = '#f8f5ed'
  ctx.fill()
  ctx.restore()

  if (state.fanShape === 'fold') {
    drawFoldFanRibs(ctx)
  } else {
    drawFanHandleAndTassel(ctx, state.fanShape)
  }

  ctx.save()
  createFanPath(ctx, state.fanShape)
  ctx.clip()

  ctx.drawImage(paperGrainCanvas, 0, 0)
  ctx.drawImage(fanLayerCanvas, 0, 0)

  if (state.fanShape === 'fold') {
    const cx = HALF
    const cy = 892
    const halfAngle = 1.19
    const startAngle = -Math.PI / 2 - halfAngle
    const folds = 16
    const step = (halfAngle * 2) / folds

    for (let i = 0; i < folds; i++) {
      const a1 = startAngle + i * step
      const a2 = a1 + step
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.arc(cx, cy, 740, a1, a2)
      ctx.closePath()
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 16, 12, 0.05)' : 'rgba(255, 252, 244, 0.065)'
      ctx.fill()
    }
    ctx.strokeStyle = 'rgba(102, 74, 48, 0.14)'
    ctx.lineWidth = 2.2
    for (let i = 1; i < folds; i++) {
      const a = startAngle + i * step
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * 264, cy + Math.sin(a) * 264)
      ctx.lineTo(cx + Math.cos(a) * 724, cy + Math.sin(a) * 724)
      ctx.stroke()
    }
  }

  if (scanProgress !== null) {
    const shapeId = SHAPE_IDS[state.fanShape]
    const b = FAN_BOUNDS[shapeId]
    const limit = scanProgress * (state.dipDepth / 100)
    ctx.save()
    if (dipStyle === 'diagonal') {
      const sVal = b.dMin + (b.dMax - b.dMin) * limit
      const sPx = sVal * HALF
      ctx.translate(HALF, HALF)
      ctx.rotate(-DIAG_ANGLE)
      ctx.fillStyle = 'rgba(56, 102, 98, 0.13)'
      ctx.fillRect(-SIZE * 1.4, -SIZE * 1.4, SIZE * 2.8, SIZE * 1.4 + sPx)
      ctx.strokeStyle = 'rgba(248, 240, 220, 0.94)'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.moveTo(-SIZE * 1.4, sPx)
      ctx.lineTo(SIZE * 1.4, sPx)
      ctx.stroke()
    } else {
      const yPx = (b.yMin + (b.yMax - b.yMin) * limit + 1) * HALF
      ctx.fillStyle = 'rgba(56, 102, 98, 0.13)'
      ctx.fillRect(0, 0, SIZE, yPx)
      ctx.strokeStyle = 'rgba(248, 240, 220, 0.94)'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.moveTo(0, yPx)
      ctx.lineTo(SIZE, yPx)
      ctx.stroke()
    }
    ctx.restore()
  }

  if (includeSeal) {
    renderSeal(ctx, state.seal, state.fanShape)
  }

  ctx.restore()

  ctx.save()
  createFanPath(ctx, state.fanShape)
  if (state.fanShape === 'fold') {
    ctx.strokeStyle = '#c8beaa'
    ctx.lineWidth = 4
  } else {
    ctx.strokeStyle = '#6f4e32'
    ctx.lineWidth = 8.4
  }
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255, 250, 238, 0.35)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()
}

export interface RenderFanIconOptions {
  transparentBg?: boolean
  fillRatio?: number
}

export function renderFanIconCanvas(
  fanLayerCanvas: HTMLCanvasElement,
  paperGrainCanvas: HTMLCanvasElement,
  state: Pick<AppState, 'fanShape' | 'dipStyle' | 'dipDepth' | 'seal'>,
  size: number,
  opts: RenderFanIconOptions = {}
): HTMLCanvasElement {
  const { transparentBg = false, fillRatio = 0.78 } = opts

  const srcCanvas = document.createElement('canvas')
  srcCanvas.width = SIZE
  srcCanvas.height = SIZE
  const sCtx = srcCanvas.getContext('2d')!
  renderFanToContext(sCtx, fanLayerCanvas, paperGrainCanvas, state, {
    withBg: false,
    scanProgress: null,
    includeSeal: true
  })

  // Find tight bounding box of the rendered fan so round, folding, and begonia fans center accurately.
  const pixels = sCtx.getImageData(0, 0, SIZE, SIZE).data
  let minX = SIZE
  let minY = SIZE
  let maxX = 0
  let maxY = 0
  for (let y = 0; y < SIZE; y += 2) {
    for (let x = 0; x < SIZE; x += 2) {
      if (pixels[(y * SIZE + x) * 4 + 3] > 8) {
        if (x < minX) minX = x
        if (y < minY) minY = y
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
      }
    }
  }
  if (minX >= maxX || minY >= maxY) {
    minX = 0
    minY = 0
    maxX = SIZE - 1
    maxY = SIZE - 1
  }
  const boxW = maxX - minX + 1
  const boxH = maxY - minY + 1

  const outCanvas = document.createElement('canvas')
  outCanvas.width = size
  outCanvas.height = size
  const oCtx = outCanvas.getContext('2d')!
  if (!transparentBg) {
    const grad = oCtx.createLinearGradient(0, 0, size, size)
    grad.addColorStop(0, '#faf6ec')
    grad.addColorStop(1, '#efe6d2')
    oCtx.fillStyle = grad
    oCtx.fillRect(0, 0, size, size)
  }

  const maxDim = Math.max(boxW, boxH)
  const scale = (size * fillRatio) / maxDim
  const drawW = boxW * scale
  const drawH = boxH * scale
  const dx = (size - drawW) * 0.5
  const dy = (size - drawH) * 0.5
  oCtx.imageSmoothingEnabled = true
  oCtx.imageSmoothingQuality = 'high'
  oCtx.drawImage(srcCanvas, minX, minY, boxW, boxH, dx, dy, drawW, drawH)
  return outCanvas
}

export function renderFanIconDataUrl(
  fanLayerCanvas: HTMLCanvasElement,
  paperGrainCanvas: HTMLCanvasElement,
  state: Pick<AppState, 'fanShape' | 'dipStyle' | 'dipDepth' | 'seal'>,
  size = 180,
  opts: RenderFanIconOptions = {}
): string {
  return renderFanIconCanvas(fanLayerCanvas, paperGrainCanvas, state, size, opts).toDataURL('image/png')
}

export function exportFanPng(
  fanLayerCanvas: HTMLCanvasElement,
  paperGrainCanvas: HTMLCanvasElement,
  state: Pick<AppState, 'fanShape' | 'dipStyle' | 'dipDepth' | 'seal'>,
  locale: Locale = 'zh'
): void {
  const outSize = 1536
  const outCanvas = document.createElement('canvas')
  outCanvas.width = outSize
  outCanvas.height = outSize
  const o = outCanvas.getContext('2d')!
  o.scale(1.5, 1.5)
  renderFanToContext(o, fanLayerCanvas, paperGrainCanvas, state, {
    withBg: true,
    scanProgress: null,
    includeSeal: true
  })

  savePng(outCanvas, state.fanShape, locale)
}
