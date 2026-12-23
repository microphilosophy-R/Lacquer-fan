import {
  BAKE_BATCH,
  BAKE_THRESHOLD,
  BASIN_NORM_RADIUS,
  HALF,
  MAX_UNDO,
  PIGMENTS,
  SHAPE_IDS,
  SIZE,
  STYLE_IDS,
  canvasToNorm,
  cloneOps,
  normToCanvas,
  type AppState,
  type DipOverlayState,
  type DipStyle,
  type FanShape,
  type HistorySnapshot,
  type MarblingOp,
  type PresetId,
  type Ripple,
  type SealText,
  type StepId,
  type ToolMode
} from './model.ts'
import { FAN_BOUNDS, getDipProgressNorm, mapFanToWaterNorm, sdfFan } from './geometry.ts'
import {
  buildPresetOps,
  createCombOp,
  createDipOp,
  createDropOp,
  createTineOp,
  createVortexOp,
  createWaveOp,
  traceWaterCPU
} from './marbling.ts'
import { createMarblingGL } from './gl.ts'
import { createPaperGrainCanvas, exportFanPng, renderFanIconDataUrl, renderFanToContext } from './fan.ts'
import { createSoundFX } from './sound.ts'
import { android, connectAndroid, pinAndroidIcon, showToast } from './android.ts'
import { applyAppIcon, clearCustomIcon, getSavedCustomIcon, saveCustomIcon } from './icon.ts'
import { setupOffline } from './offline.ts'
import { dipDemoSvg, drawDipGuidePreview, fanSvg, headerIcon, toolSvg } from './visuals.ts'
import {
  detectInitialLocale,
  dipDescKey,
  fanDescKey,
  modeHint,
  saveLocale,
  t,
  type MessageKey
} from './language.ts'

function requireEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id)
  if (!el) throw new Error(`Missing required element #${id}`)
  return el as T
}

const deskEl = requireEl<HTMLElement>('desk')
const deskRightEl = requireEl<HTMLElement>('desk-right')
const basinStageWrap = requireEl<HTMLElement>('basin-stage-wrap')
const fanStageWrap = requireEl<HTMLElement>('fan-stage-wrap')
const waterCanvas = requireEl<HTMLCanvasElement>('waterCanvas')
const wCtx = waterCanvas.getContext('2d')!
const overlayCanvas = requireEl<HTMLCanvasElement>('waterOverlayCanvas')
const oCtx = overlayCanvas.getContext('2d')!
const miniWaterCanvas = requireEl<HTMLCanvasElement>('miniWaterCanvas')
const miniCtx = miniWaterCanvas.getContext('2d')!
const fanCanvas = requireEl<HTMLCanvasElement>('fanCanvas')
const fCtx = fanCanvas.getContext('2d')!
const fanPreviewOverlay = requireEl<HTMLCanvasElement>('fanPreviewOverlay')
const fpCtx = fanPreviewOverlay.getContext('2d')!

const waterHintEl = requireEl<HTMLElement>('waterHint')
const dipStageCaptionEl = requireEl<HTMLElement>('dipStageCaption')
const fanHintEl = requireEl<HTMLElement>('fanHint')
const selectedFanNameEl = requireEl<HTMLElement>('selectedFanName')
const selectedFanDescEl = requireEl<HTMLElement>('selectedFanDesc')
const depthControlGroup = requireEl<HTMLElement>('depthControlGroup')
const dropperPopover = requireEl<HTMLElement>('dropper-popover')
const paletteEl = requireEl<HTMLElement>('palette')
const activePigmentNameEl = requireEl<HTMLElement>('activePigmentName')
const toolRackEl = requireEl<HTMLElement>('tool-rack')
const fanRackEl = requireEl<HTMLElement>('fan-rack')
const dipRackEl = requireEl<HTMLElement>('dip-rack')
const dropSizeInput = requireEl<HTMLInputElement>('dropSize')
const dropSizeValue = requireEl<HTMLOutputElement>('dropSizeValue')
const dipDepthInput = requireEl<HTMLInputElement>('dipDepth')
const dipDepthValue = requireEl<HTMLOutputElement>('dipDepthValue')

const iconSound = requireEl<HTMLElement>('iconSound')
const iconFullscreen = requireEl<HTMLElement>('iconFullscreen')
const iconHelp = requireEl<HTMLElement>('iconHelp')
const iconClosePopover = requireEl<HTMLElement>('iconClosePopover')

const btnSound = requireEl<HTMLButtonElement>('btnSound')
const btnLang = requireEl<HTMLButtonElement>('btnLang')
const btnFullscreen = requireEl<HTMLButtonElement>('btnFullscreen')
const btnHelp = requireEl<HTMLElement>('btnHelp')
const craftNotes = requireEl<HTMLDetailsElement>('craftNotes')
const btnClosePopover = requireEl<HTMLButtonElement>('btnClosePopover')
const btnUndo = requireEl<HTMLButtonElement>('btnUndo')
const btnRedo = requireEl<HTMLButtonElement>('btnRedo')
const btnRandomDrop = requireEl<HTMLButtonElement>('btnRandomDrop')
const btnClearWater = requireEl<HTMLButtonElement>('btnClearWater')
const btnStep1Next = requireEl<HTMLButtonElement>('btnStep1Next')
const btnStep2Next = requireEl<HTMLButtonElement>('btnStep2Next')
const btnDip = requireEl<HTMLButtonElement>('btnDip')
const btnNewCraft = requireEl<HTMLButtonElement>('btnNewCraft')
const btnSetIcon = requireEl<HTMLButtonElement>('btnSetIcon')
const btnResetIcon = requireEl<HTMLButtonElement>('btnResetIcon')
const appIconStatusEl = requireEl<HTMLElement>('appIconStatus')
const btnSave = requireEl<HTMLButtonElement>('btnSave')
const miniBasinBtn = requireEl<HTMLButtonElement>('miniBasinBtn')
const srAnnouncer = requireEl<HTMLElement>('srAnnouncer')

const fanLayerCanvas = document.createElement('canvas')
fanLayerCanvas.width = SIZE
fanLayerCanvas.height = SIZE
const flCtx = fanLayerCanvas.getContext('2d')!

const preDipFanCanvas = document.createElement('canvas')
preDipFanCanvas.width = SIZE
preDipFanCanvas.height = SIZE
const pdCtx = preDipFanCanvas.getContext('2d')!

const paperGrainCanvas = createPaperGrainCanvas()
const glEngine = createMarblingGL(wCtx, flCtx)

let ops: MarblingOp[] = []
let hasBaseTex = false
let preDipSnapshot: HistorySnapshot | null = null
const undoStack: HistorySnapshot[] = []
const redoStack: HistorySnapshot[] = []
const ripples: Ripple[] = []
let dipOverlayState: DipOverlayState | null = null
let overlayRafId = 0
let guideRafId = 0
let hoveredDipStyle: DipStyle | null = null
let waveStart: { x: number; y: number } | null = null
let dropperPopoverOpen = false
let isCustomIcon = false
let refreshOffline: (() => void) | undefined

function updateAppIconStatus(custom = isCustomIcon): void {
  isCustomIcon = custom
  appIconStatusEl.textContent = t(state.locale, custom ? 'appIconCustomDesc' : 'appIconDefaultDesc')
}

function loadWebFontsIfOnline(): void {
  if (android || !navigator.onLine) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@400;500;600;700&display=swap'
  link.media = 'print'
  link.onload = () => { link.media = 'all' }
  link.onerror = () => { link.remove() }
  document.head.appendChild(link)
}

const state: AppState = {
  step: 1,
  mode: 'drop',
  pigment: PIGMENTS[0],
  dropRadius: 42,
  fanShape: 'round',
  dipStyle: 'straight',
  dipDepth: 100,
  seal: '漆韵',
  dipCount: 0,
  hasDipped: false,
  activePreset: 'landscape',
  isDipping: false,
  isPointerDown: false,
  pointerInside: false,
  pointerX: HALF,
  pointerY: HALF,
  lastX: HALF,
  lastY: HALF,
  strokeAngle: 0,
  dropSeed: 1,
  soundEnabled: false,
  locale: detectInitialLocale()
}

const soundFX = createSoundFX(() => state.soundEnabled)
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

const TOOL_ORDER: readonly ToolMode[] = ['drop', 'stir', 'comb', 'swirl', 'wave']
const FAN_ORDER: readonly FanShape[] = ['round', 'fold', 'begonia']
const DIP_ORDER: readonly DipStyle[] = ['straight', 'sway', 'rotate', 'diagonal']

const TOOL_LABEL_KEYS: Record<ToolMode, MessageKey> = {
  drop: 'toolDropShort',
  stir: 'toolStirShort',
  comb: 'toolCombShort',
  swirl: 'toolSwirlShort',
  wave: 'toolWaveShort'
}

const FAN_LABEL_KEYS: Record<FanShape, MessageKey> = {
  round: 'shapeRound',
  fold: 'shapeFold',
  begonia: 'shapeBegonia'
}

const DIP_LABEL_KEYS: Record<DipStyle, MessageKey> = {
  straight: 'dipStraight',
  sway: 'dipSway',
  rotate: 'dipRotate',
  diagonal: 'dipDiagonal'
}

// 初始化无边框图标
iconHelp.innerHTML = headerIcon('help')
iconClosePopover.innerHTML = headerIcon('close')

function syncHeaderIcons(): void {
  iconSound.innerHTML = headerIcon(state.soundEnabled ? 'wave' : 'mute')
  iconFullscreen.innerHTML = headerIcon(document.fullscreenElement ? 'shrink' : 'expand')
}

function announce(text: string): void {
  srAnnouncer.textContent = ''
  requestAnimationFrame(() => {
    srAnnouncer.textContent = text
  })
}

function syncSliderVisual(slider: HTMLInputElement): void {
  slider.style.setProperty('--attr-min', slider.min || '0')
  slider.style.setProperty('--attr-max', slider.max || '100')
  slider.style.setProperty('--control-value', slider.value)
}

function updateHistoryButtons(): void {
  btnUndo.disabled = state.isDipping || undoStack.length === 0
  btnRedo.disabled = state.isDipping || redoStack.length === 0
}

function setDropperPopoverOpen(open: boolean): void {
  dropperPopoverOpen = open
  dropperPopover.hidden = !open
  const dropBtn = toolRackEl.querySelector<HTMLButtonElement>('[data-mode="drop"]')
  if (dropBtn) {
    dropBtn.setAttribute('aria-expanded', String(open))
  }
}

function syncMiniBasin(): void {
  miniCtx.clearRect(0, 0, miniWaterCanvas.width, miniWaterCanvas.height)
  miniCtx.drawImage(waterCanvas, 0, 0, miniWaterCanvas.width, miniWaterCanvas.height)
}

function clearFanSurface(): void {
  flCtx.clearRect(0, 0, SIZE, SIZE)
  pdCtx.clearRect(0, 0, SIZE, SIZE)
  state.dipCount = 0
  state.hasDipped = false
  deskEl.dataset.dipped = 'false'
  renderFan(null)
}

function pushUndo(): void {
  undoStack.push({ ops: cloneOps(ops), hasBaseTex })
  if (undoStack.length > MAX_UNDO) {
    undoStack.shift()
  }
  redoStack.length = 0
  updateHistoryButtons()
}

function undoWater(): void {
  if (state.isDipping || undoStack.length === 0) return
  redoStack.push({ ops: cloneOps(ops), hasBaseTex })
  const snap = undoStack.pop()!
  ops = snap.ops
  hasBaseTex = snap.hasBaseTex
  updateHistoryButtons()
  renderWater(4)
  announce(state.locale === 'zh' ? '已撤销上一步水面操作' : 'Undid last basin action')
}

function redoWater(): void {
  if (state.isDipping || redoStack.length === 0) return
  undoStack.push({ ops: cloneOps(ops), hasBaseTex })
  const snap = redoStack.pop()!
  ops = snap.ops
  hasBaseTex = snap.hasBaseTex
  updateHistoryButtons()
  renderWater(4)
  announce(state.locale === 'zh' ? '已重做水面操作' : 'Redid basin action')
}

// CPU analytic fallback
const cpuCanvas = document.createElement('canvas')
cpuCanvas.width = 512
cpuCanvas.height = 512
const cpuCtx = cpuCanvas.getContext('2d')!
const cpuImg = cpuCtx.createImageData(512, 512)

function renderWaterCPU(): void {
  const out = cpuImg.data
  for (let y = 0; y < 512; y++) {
    const ny = (y / 512) * 2 - 1
    for (let x = 0; x < 512; x++) {
      const nx = (x / 512) * 2 - 1
      const r = Math.hypot(nx, ny)
      const rimFade = Math.max(0, Math.min(1, (BASIN_NORM_RADIUS + 0.014 - r) / 0.022))
      const hit = traceWaterCPU(nx, ny, ops, ops.length)
      const tVal = Math.min(1, r)
      const bgR = 25 - tVal * 11
      const bgG = 30 - tVal * 13
      const bgB = 36 - tVal * 14
      const a = hit[3] * rimFade
      const idx = (y * 512 + x) * 4
      out[idx] = Math.round(hit[0] * 255 * a + bgR * (1 - a))
      out[idx + 1] = Math.round(hit[1] * 255 * a + bgG * (1 - a))
      out[idx + 2] = Math.round(hit[2] * 255 * a + bgB * (1 - a))
      out[idx + 3] = 255
    }
  }
  cpuCtx.putImageData(cpuImg, 0, 0)
  wCtx.clearRect(0, 0, SIZE, SIZE)
  wCtx.drawImage(cpuCanvas, 0, 0, SIZE, SIZE)
}

function renderDipFanCPU(sourceOpsCount: number, shapeId: number, styleId: number, depthRatio: number, scanProgress: number): void {
  const tmp = document.createElement('canvas')
  tmp.width = 512
  tmp.height = 512
  const tCtx = tmp.getContext('2d')!
  tCtx.drawImage(preDipFanCanvas, 0, 0, 512, 512)
  const img = tCtx.getImageData(0, 0, 512, 512)
  const data = img.data
  const limit = scanProgress * depthRatio

  for (let y = 0; y < 512; y++) {
    const fy = (y / 512) * 2 - 1
    for (let x = 0; x < 512; x++) {
      const fx = (x / 512) * 2 - 1
      if (sdfFan(fx, fy, shapeId) > 0.002) continue
      if (getDipProgressNorm(fx, fy, shapeId, styleId) > limit) continue
      const [wx, wy] = mapFanToWaterNorm(fx, fy, shapeId, styleId)
      if (Math.hypot(wx, wy) > BASIN_NORM_RADIUS + 0.01) continue
      const hit = traceWaterCPU(wx, wy, ops, sourceOpsCount)
      const srcA = hit[3] * 0.96
      if (srcA < 0.005) continue
      const idx = (y * 512 + x) * 4
      const dstA = data[idx + 3] / 255
      const outA = srcA + dstA * (1 - srcA)
      data[idx] = Math.round((hit[0] * 255 * srcA + data[idx] * dstA * (1 - srcA)) / outA)
      data[idx + 1] = Math.round((hit[1] * 255 * srcA + data[idx + 1] * dstA * (1 - srcA)) / outA)
      data[idx + 2] = Math.round((hit[2] * 255 * srcA + data[idx + 2] * dstA * (1 - srcA)) / outA)
      data[idx + 3] = Math.round(outA * 255)
    }
  }
  tCtx.putImageData(img, 0, 0)
  flCtx.clearRect(0, 0, SIZE, SIZE)
  flCtx.drawImage(tmp, 0, 0, SIZE, SIZE)
}

function maybeBakeOverflow(): void {
  if (!glEngine.available || ops.length <= BAKE_THRESHOLD) return
  const batch = ops.slice(0, BAKE_BATCH)
  glEngine.bakeOldest(batch, hasBaseTex)
  ops = ops.slice(BAKE_BATCH)
  hasBaseTex = true
  undoStack.length = 0
  redoStack.length = 0
  updateHistoryButtons()
}

function renderWater(samples = 4): void {
  if (glEngine.available) {
    glEngine.renderWater(ops, ops.length, hasBaseTex, samples)
  } else {
    renderWaterCPU()
  }
  if (!state.hasDipped) {
    syncMiniBasin()
  }
}

function renderFan(scanProgress: number | null = null): void {
  renderFanToContext(fCtx, fanLayerCanvas, paperGrainCanvas, state, {
    scanProgress,
    includeSeal: true
  })
}

// ================= 第三步动态轨迹引导 =================
function shouldShowDipGuide(): boolean {
  return state.step === 3 && !state.isDipping && !state.hasDipped
}

function stopGuideLoop(): void {
  if (guideRafId) {
    cancelAnimationFrame(guideRafId)
    guideRafId = 0
  }
  fpCtx.clearRect(0, 0, SIZE, SIZE)
}

function guideFrame(nowMs: number): void {
  guideRafId = 0
  if (!shouldShowDipGuide()) {
    fpCtx.clearRect(0, 0, SIZE, SIZE)
    return
  }
  const activeStyle = hoveredDipStyle ?? state.dipStyle
  const timeSec = reducedMotionQuery.matches ? 0.52 : nowMs / 1000
  drawDipGuidePreview(fpCtx, state.fanShape, activeStyle, state.dipDepth, timeSec)
  if (!reducedMotionQuery.matches) {
    guideRafId = requestAnimationFrame(guideFrame)
  }
}

function syncGuideLoop(): void {
  if (shouldShowDipGuide()) {
    if (!guideRafId) guideRafId = requestAnimationFrame(guideFrame)
  } else {
    stopGuideLoop()
  }
}

function syncStepTabButtons(): void {
  document.querySelectorAll<HTMLButtonElement>('button[data-step-indicator]').forEach(btn => {
    btn.disabled = state.isDipping
  })
}

// ================= 步骤切换 =================
function syncActionGroups(): void {
  document.querySelectorAll<HTMLElement>('[data-actions]').forEach(el => {
    const key = el.dataset.actions
    if (state.step === 1) el.hidden = key !== '1'
    else if (state.step === 2) el.hidden = key !== '2'
    else el.hidden = state.hasDipped ? key !== '3-post' : key !== '3-pre'
  })

  // 染色完成后锁定入水参数，突出成品展示与“制作新扇 / 设为图标 / 保存 PNG”
  depthControlGroup.hidden = state.hasDipped
  document.querySelectorAll<HTMLButtonElement>('.dip-card').forEach(btn => {
    btn.disabled = state.hasDipped
  })
}

function restorePreDipCache(announceRestore = false): void {
  if (!state.hasDipped || !preDipSnapshot) return
  ops = cloneOps(preDipSnapshot.ops)
  hasBaseTex = preDipSnapshot.hasBaseTex
  preDipSnapshot = null
  clearFanSurface()
  renderWater(4)
  if (announceRestore) {
    announce(state.locale === 'zh' ? '已恢复染前水纹缓存并重置素扇' : 'Restored pre-dip water cache and blank fan')
  }
}

function setStep(step: StepId): void {
  if (state.isDipping) return
  state.step = step
  deskEl.dataset.step = String(step)
  deskEl.dataset.dipped = state.hasDipped ? 'true' : 'false'

  if (step !== 1) setDropperPopoverOpen(false)

  document.querySelectorAll<HTMLElement>('[data-step-indicator]').forEach(el => {
    const num = Number(el.dataset.stepIndicator)
    if (num === step) {
      el.setAttribute('aria-current', 'step')
      el.removeAttribute('data-completed')
    } else if (num < step) {
      el.removeAttribute('aria-current')
      el.setAttribute('data-completed', 'true')
    } else {
      el.removeAttribute('aria-current')
      el.removeAttribute('data-completed')
    }
  })

  document.querySelectorAll<HTMLElement>('[data-step-panel]').forEach(el => {
    el.hidden = Number(el.dataset.stepPanel) !== step
  })
  document.querySelectorAll<HTMLElement>('[data-rack-panel]').forEach(el => {
    el.hidden = Number(el.dataset.rackPanel) !== step
  })

  syncActionGroups()
  syncStepTabButtons()

  const showBasin = step === 1
  basinStageWrap.classList.toggle('active', showBasin)
  basinStageWrap.setAttribute('aria-hidden', showBasin ? 'false' : 'true')
  fanStageWrap.classList.toggle('active', !showBasin)
  fanStageWrap.setAttribute('aria-hidden', showBasin ? 'true' : 'false')

  if (showBasin) {
    stopGuideLoop()
    renderWater(4)
  } else {
    renderFan(null)
    if (step === 3) {
      syncGuideLoop()
    } else {
      stopGuideLoop()
    }
  }
  updateFanStatusHint()
}

// 缓存回退补漆：若已染色，清除扇子与消耗后的水面，读取染前缓存重新生成水面和素扇
function returnToEditBasin(): void {
  if (state.isDipping) return
  restorePreDipCache(true)
  setStep(1)
}

// 制作新扇：同时重置扇子与水盆至全新预设，回到第一步
function startNewCraft(): void {
  if (state.isDipping) return
  preDipSnapshot = null
  undoStack.length = 0
  redoStack.length = 0
  ripples.length = 0
  clearFanSurface()
  ops = buildPresetOps(state.activePreset)
  hasBaseTex = false
  updateHistoryButtons()
  setStep(1)
  announce(state.locale === 'zh' ? '已重置扇面与水盆，开始新作品' : 'Reset fan and basin for a new piece')
}

function triggerFanEntrance(shape: FanShape): void {
  fanStageWrap.classList.remove('anim-round', 'anim-fold', 'anim-begonia')
  void fanStageWrap.offsetWidth
  fanStageWrap.classList.add(`anim-${shape}`)
}

// ================= 水盆叠加层 =================
function scheduleOverlay(): void {
  if (overlayRafId) return
  overlayRafId = requestAnimationFrame(renderOverlayFrame)
}

function drawDipWaterLine(ctx: CanvasRenderingContext2D, dState: DipOverlayState): void {
  const shapeId = SHAPE_IDS[state.fanShape]
  const styleId = STYLE_IDS[state.dipStyle]
  const b = FAN_BOUNDS[shapeId]
  const limit = dState.scanProgress * (state.dipDepth / 100)
  const diagSin = Math.sin((28 * Math.PI) / 180)
  const diagCos = Math.cos((28 * Math.PI) / 180)

  ctx.save()
  ctx.strokeStyle = 'rgba(250, 240, 214, 0.95)'
  ctx.lineWidth = 4.0
  ctx.setLineDash([14, 10])
  ctx.beginPath()
  const samples = 56
  if (styleId === 3) {
    const sVal = b.dMin + (b.dMax - b.dMin) * limit
    for (let i = 0; i <= samples; i++) {
      const u = (i / samples) * 2 - 1
      const fx = diagSin * sVal + diagCos * u * 1.15
      const fy = diagCos * sVal - diagSin * u * 1.15
      const [wx, wy] = mapFanToWaterNorm(fx, fy, shapeId, styleId)
      const [cx, cy] = normToCanvas(wx, wy)
      if (i === 0) ctx.moveTo(cx, cy)
      else ctx.lineTo(cx, cy)
    }
  } else {
    const fy = b.yMin + (b.yMax - b.yMin) * limit
    for (let i = 0; i <= samples; i++) {
      const fx = (i / samples) * 2 - 1
      const [wx, wy] = mapFanToWaterNorm(fx, fy, shapeId, styleId)
      const [cx, cy] = normToCanvas(wx, wy)
      if (i === 0) ctx.moveTo(cx, cy)
      else ctx.lineTo(cx, cy)
    }
  }
  ctx.stroke()
  ctx.restore()
}

function renderOverlayFrame(): void {
  overlayRafId = 0
  oCtx.clearRect(0, 0, SIZE, SIZE)

  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i]
    rp.r += (rp.maxR - rp.r) * 0.08 + 2.2
    rp.life -= 0.028
    if (rp.life <= 0) {
      ripples.splice(i, 1)
      continue
    }
    oCtx.save()
    oCtx.strokeStyle = `rgba(244, 240, 230, ${rp.life * 0.44})`
    oCtx.lineWidth = 3.0
    oCtx.beginPath()
    oCtx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2)
    oCtx.stroke()
    oCtx.restore()
  }

  if (dipOverlayState) drawDipWaterLine(oCtx, dipOverlayState)

  if (state.step === 1 && state.pointerInside && !state.isDipping) {
    const dist = Math.hypot(state.pointerX - HALF, state.pointerY - HALF)
    if (dist <= BASIN_NORM_RADIUS * HALF + 6) {
      oCtx.save()
      if (state.mode === 'drop') {
        const rPx = state.dropRadius * 2
        oCtx.strokeStyle = 'rgba(246, 242, 232, 0.88)'
        oCtx.lineWidth = 2.8
        oCtx.setLineDash([10, 8])
        oCtx.beginPath()
        oCtx.arc(state.pointerX, state.pointerY, rPx, 0, Math.PI * 2)
        oCtx.stroke()
        oCtx.setLineDash([])
        oCtx.fillStyle = state.pigment.hex
        oCtx.beginPath()
        oCtx.arc(state.pointerX, state.pointerY, 8.5, 0, Math.PI * 2)
        oCtx.fill()
      } else if (state.mode === 'stir') {
        oCtx.strokeStyle = 'rgba(246, 242, 232, 0.9)'
        oCtx.lineWidth = 2.6
        oCtx.beginPath()
        oCtx.arc(state.pointerX, state.pointerY, 12, 0, Math.PI * 2)
        oCtx.stroke()
        oCtx.fillStyle = 'rgba(246, 242, 232, 0.95)'
        oCtx.beginPath()
        oCtx.arc(state.pointerX, state.pointerY, 3.8, 0, Math.PI * 2)
        oCtx.fill()
      } else if (state.mode === 'comb') {
        const nx = -Math.sin(state.strokeAngle)
        const ny = Math.cos(state.strokeAngle)
        const spacingPx = 0.13 * HALF
        const offsets = [-2 * spacingPx, -spacingPx, 0, spacingPx, 2 * spacingPx]
        oCtx.strokeStyle = 'rgba(246, 242, 232, 0.56)'
        oCtx.lineWidth = 2.0
        oCtx.beginPath()
        oCtx.moveTo(state.pointerX + nx * offsets[0], state.pointerY + ny * offsets[0])
        oCtx.lineTo(state.pointerX + nx * offsets[4], state.pointerY + ny * offsets[4])
        oCtx.stroke()
        for (const off of offsets) {
          oCtx.fillStyle = 'rgba(246, 242, 232, 0.94)'
          oCtx.beginPath()
          oCtx.arc(state.pointerX + nx * off, state.pointerY + ny * off, 6.2, 0, Math.PI * 2)
          oCtx.fill()
        }
      } else if (state.mode === 'swirl') {
        oCtx.strokeStyle = 'rgba(246, 242, 232, 0.82)'
        oCtx.lineWidth = 2.5
        oCtx.setLineDash([12, 10])
        oCtx.beginPath()
        oCtx.arc(state.pointerX, state.pointerY, 68, 0, Math.PI * 2)
        oCtx.stroke()
        oCtx.setLineDash([])
        oCtx.beginPath()
        oCtx.arc(state.pointerX, state.pointerY, 5.5, 0, Math.PI * 2)
        oCtx.fillStyle = 'rgba(246, 242, 232, 0.92)'
        oCtx.fill()
      } else if (state.mode === 'wave') {
        oCtx.strokeStyle = 'rgba(246, 242, 232, 0.86)'
        oCtx.lineWidth = 2.6
        oCtx.beginPath()
        for (let i = -36; i <= 36; i += 4) {
          const wx = state.pointerX + i * 2
          const wy = state.pointerY + Math.sin(i * 0.19) * 14
          if (i === -36) oCtx.moveTo(wx, wy)
          else oCtx.lineTo(wx, wy)
        }
        oCtx.stroke()
      }
      oCtx.restore()
    }
  }

  if (ripples.length > 0) scheduleOverlay()
}

// ================= 单次浸染（含染前缓存快照） =================
function startDipping(): void {
  if (state.isDipping || state.hasDipped) return
  if (ops.length === 0 && !hasBaseTex) {
    fanHintEl.textContent = t(state.locale, 'fanEmptyWater')
    announce(t(state.locale, 'fanEmptyWater'))
    return
  }

  // 在浸染前保存水纹缓存快照，用于“返回补漆”时无损还原
  preDipSnapshot = { ops: cloneOps(ops), hasBaseTex }
  syncMiniBasin()

  stopGuideLoop()
  state.isDipping = true
  btnDip.disabled = true
  syncStepTabButtons()
  updateHistoryButtons()
  fanHintEl.textContent = t(state.locale, 'fanDipping')
  announce(t(state.locale, 'fanDipping'))

  const shapeId = SHAPE_IDS[state.fanShape]
  const styleId = STYLE_IDS[state.dipStyle]
  const depthRatio = state.dipDepth / 100
  const sourceOpCount = ops.length

  pdCtx.clearRect(0, 0, SIZE, SIZE)
  pdCtx.drawImage(fanLayerCanvas, 0, 0)
  if (glEngine.available) {
    glEngine.uploadPrevFan(preDipFanCanvas)
    glEngine.uploadOps(ops, sourceOpCount)
  }

  const dipOp = createDipOp(shapeId, styleId, depthRatio, 0)
  ops.push(dipOp)

  const stepSize = reducedMotionQuery.matches ? 0.35 : 0.032
  soundFX.playDipSweep(0.85)
  let progress = 0

  function tick(): void {
    progress = Math.min(1, progress + stepSize)
    dipOp.r1[0] = progress
    const isFinal = progress >= 1
    const samples = isFinal ? 4 : 1

    if (glEngine.available) {
      glEngine.renderDipFan(sourceOpCount, hasBaseTex, shapeId, styleId, depthRatio, progress, samples)
      glEngine.renderWater(ops, ops.length, hasBaseTex, samples)
    } else if (isFinal || progress === stepSize) {
      renderDipFanCPU(sourceOpCount, shapeId, styleId, depthRatio, progress)
      renderWaterCPU()
    }

    dipOverlayState = isFinal ? null : { scanProgress: progress }
    renderFan(isFinal ? null : progress)
    renderOverlayFrame()

    if (!isFinal) {
      requestAnimationFrame(tick)
    } else {
      state.isDipping = false
      state.dipCount = 1
      state.hasDipped = true
      deskEl.dataset.dipped = 'true'
      dipOverlayState = null
      btnDip.disabled = false
      syncStepTabButtons()
      updateHistoryButtons()
      syncActionGroups()
      updateFanStatusHint()
      announce(t(state.locale, 'fanCompleted'))
    }
  }

  requestAnimationFrame(tick)
}

// ================= 构建可视化工具架 / 无边框扇形架 / 动态手法架 =================
for (const mode of TOOL_ORDER) {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'tool-card'
  btn.dataset.mode = mode
  btn.setAttribute('aria-pressed', mode === state.mode ? 'true' : 'false')
  if (mode === 'drop') {
    btn.setAttribute('aria-controls', 'dropper-popover')
    btn.setAttribute('aria-expanded', 'false')
  }
  btn.innerHTML = `${toolSvg(mode)}<span data-tool-label="${mode}"></span>`
  btn.addEventListener('click', (e) => {
    e.stopPropagation()
    if (mode === 'drop') {
      if (state.mode === 'drop') {
        setDropperPopoverOpen(!dropperPopoverOpen)
      } else {
        setMode('drop')
        setDropperPopoverOpen(true)
      }
    } else {
      setMode(mode)
      setDropperPopoverOpen(false)
    }
  })
  toolRackEl.appendChild(btn)
}

for (const shape of FAN_ORDER) {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'fan-card'
  btn.dataset.shape = shape
  btn.setAttribute('aria-pressed', shape === state.fanShape ? 'true' : 'false')
  btn.innerHTML = `${fanSvg(shape)}<span data-fan-label="${shape}"></span>`
  btn.addEventListener('click', () => {
    if (state.isDipping || state.hasDipped) return
    state.fanShape = shape
    document.querySelectorAll<HTMLButtonElement>('[data-shape]').forEach(el => {
      el.setAttribute('aria-pressed', el.dataset.shape === shape ? 'true' : 'false')
    })
    updateFanMeta()
    updateFanStatusHint()
    renderFan(null)
    triggerFanEntrance(shape)
    syncGuideLoop()
  })
  fanRackEl.appendChild(btn)
}

for (const style of DIP_ORDER) {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'dip-card'
  btn.dataset.dip = style
  btn.setAttribute('aria-pressed', style === state.dipStyle ? 'true' : 'false')
  btn.innerHTML = `${dipDemoSvg(style)}<strong data-dip-label="${style}"></strong><small data-dip-desc="${style}"></small>`
  btn.addEventListener('click', () => {
    if (state.isDipping || state.hasDipped) return
    state.dipStyle = style
    document.querySelectorAll<HTMLButtonElement>('[data-dip]').forEach(el => {
      el.setAttribute('aria-pressed', el.dataset.dip === style ? 'true' : 'false')
    })
    updateFanStatusHint()
    syncGuideLoop()
  })
  btn.addEventListener('pointerenter', () => {
    if (!state.hasDipped) {
      hoveredDipStyle = style
      syncGuideLoop()
    }
  })
  btn.addEventListener('pointerleave', () => {
    hoveredDipStyle = null
    syncGuideLoop()
  })
  dipRackEl.appendChild(btn)
}

PIGMENTS.forEach((p, idx) => {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = p.metallic ? 'swatch metallic' : 'swatch'
  btn.style.backgroundColor = p.hex
  btn.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false')
  btn.addEventListener('click', () => {
    state.pigment = p
    toolRackEl.style.setProperty('--active-pigment', p.hex)
    updatePigmentReadout()
    document.querySelectorAll('.swatch').forEach(s => s.setAttribute('aria-pressed', 'false'))
    btn.setAttribute('aria-pressed', 'true')
    setMode('drop')
  })
  paletteEl.appendChild(btn)
})

// ================= 状态文案同步 =================
function updateFanMeta(): void {
  selectedFanNameEl.textContent = t(state.locale, FAN_LABEL_KEYS[state.fanShape])
  selectedFanDescEl.textContent = t(state.locale, fanDescKey(state.fanShape))
}

function updateFanStatusHint(): void {
  if (state.hasDipped) {
    fanHintEl.textContent = t(state.locale, 'fanCompleted')
  } else {
    fanHintEl.textContent = t(state.locale, 'fanReady')
  }

  if (state.step === 2) {
    dipStageCaptionEl.textContent = t(state.locale, FAN_LABEL_KEYS[state.fanShape])
  } else if (state.step === 3) {
    dipStageCaptionEl.textContent = `${t(state.locale, DIP_LABEL_KEYS[state.dipStyle])} · ${t(state.locale, dipDescKey(state.dipStyle))}`
  } else {
    dipStageCaptionEl.textContent = ''
  }
}

function updatePigmentReadout(): void {
  const p = state.pigment
  activePigmentNameEl.textContent = state.locale === 'zh'
    ? `${p.name} · ${p.note}`
    : `${p.enName} · ${p.enNote}`
}

function updateDropSize(): void {
  state.dropRadius = Number(dropSizeInput.value)
  dropSizeValue.textContent = `${state.dropRadius} px`
  dropSizeInput.setAttribute('aria-valuetext', state.locale === 'zh' ? `${state.dropRadius} 像素` : `${state.dropRadius} pixels`)
  syncSliderVisual(dropSizeInput)
  renderOverlayFrame()
}

function updateDipDepth(): void {
  state.dipDepth = Number(dipDepthInput.value)
  const key: MessageKey = state.dipDepth >= 98 ? 'depthFull' : state.dipDepth >= 70 ? 'depthPartial' : 'depthWide'
  const label = t(state.locale, key)
  dipDepthValue.textContent = `${state.dipDepth}% ${label}`
  dipDepthInput.setAttribute('aria-valuetext', `${state.dipDepth}% ${label}`)
  syncSliderVisual(dipDepthInput)
  if (state.step === 3) syncGuideLoop()
}

function applyLocale(): void {
  const loc = state.locale
  document.documentElement.lang = loc === 'zh' ? 'zh-CN' : 'en'
  document.title = t(loc, 'pageTitle')

  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n as MessageKey | undefined
    if (key) el.textContent = t(loc, key)
  })

  for (const mode of TOOL_ORDER) {
    const span = toolRackEl.querySelector<HTMLElement>(`[data-tool-label="${mode}"]`)
    if (span) span.textContent = t(loc, TOOL_LABEL_KEYS[mode])
  }
  for (const shape of FAN_ORDER) {
    const span = fanRackEl.querySelector<HTMLElement>(`[data-fan-label="${shape}"]`)
    if (span) span.textContent = t(loc, FAN_LABEL_KEYS[shape])
  }
  for (const style of DIP_ORDER) {
    const lbl = dipRackEl.querySelector<HTMLElement>(`[data-dip-label="${style}"]`)
    const dsc = dipRackEl.querySelector<HTMLElement>(`[data-dip-desc="${style}"]`)
    if (lbl) lbl.textContent = t(loc, DIP_LABEL_KEYS[style])
    if (dsc) dsc.textContent = t(loc, dipDescKey(style))
  }

  btnSound.setAttribute('aria-label', t(loc, 'sound'))
  btnSound.title = t(loc, 'sound')
  btnLang.textContent = t(loc, 'langToggleLabel')
  btnLang.setAttribute('aria-label', t(loc, 'langToggleAria'))
  btnFullscreen.setAttribute('aria-label', t(loc, 'fullscreen'))
  btnFullscreen.title = t(loc, 'fullscreen')
  btnHelp.setAttribute('aria-label', t(loc, 'craftNotes'))
  btnHelp.title = t(loc, 'craftNotes')
  btnClosePopover.setAttribute('aria-label', t(loc, 'closePopover'))
  miniBasinBtn.title = t(loc, 'backToBasin')
  updateAppIconStatus()
  refreshOffline?.()

  waterHintEl.textContent = modeHint(loc, state.mode)
  updateFanMeta()
  updateFanStatusHint()
  updatePigmentReadout()
  updateDropSize()
  updateDipDepth()

  document.querySelectorAll<HTMLButtonElement>('.swatch').forEach((btn, idx) => {
    const p = PIGMENTS[idx]
    btn.setAttribute('aria-label', loc === 'zh' ? `${p.name}，${p.note}` : `${p.enName}, ${p.enNote}`)
    btn.title = loc === 'zh' ? `${p.name} · ${p.note}` : `${p.enName} · ${p.enNote}`
  })
}

function setMode(mode: ToolMode): void {
  state.mode = mode
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(btn => {
    btn.setAttribute('aria-pressed', btn.dataset.mode === mode ? 'true' : 'false')
  })
  waterHintEl.textContent = modeHint(state.locale, mode)
  renderOverlayFrame()
}

function setPressedGroup(selector: string, activeEl: Element): void {
  document.querySelectorAll(selector).forEach(btn => {
    btn.setAttribute('aria-pressed', btn === activeEl ? 'true' : 'false')
  })
}

function applyPreset(name: PresetId, saveHistory = false): void {
  if (state.isDipping) return
  if (saveHistory) pushUndo()
  state.activePreset = name
  ops = buildPresetOps(name)
  hasBaseTex = false
  ripples.length = 0
  renderWater(4)
  renderOverlayFrame()
}

// ================= 事件绑定 =================
document.querySelectorAll<HTMLButtonElement>('button[data-step-indicator]').forEach(btn => {
  btn.addEventListener('click', () => {
    if (state.isDipping) return
    const targetStep = Number(btn.dataset.stepIndicator) as StepId
    if (targetStep === state.step) return
    if (state.hasDipped && (targetStep === 1 || targetStep === 2)) {
      restorePreDipCache(true)
    }
    setStep(targetStep)
  })
})

btnStep1Next.addEventListener('click', () => setStep(2))
btnStep2Next.addEventListener('click', () => setStep(3))
miniBasinBtn.addEventListener('click', returnToEditBasin)
btnNewCraft.addEventListener('click', startNewCraft)

btnClosePopover.addEventListener('click', () => setDropperPopoverOpen(false))

document.addEventListener('click', (e: MouseEvent) => {
  const target = e.target as Node
  if (dropperPopoverOpen && !deskRightEl.contains(target)) {
    setDropperPopoverOpen(false)
  }
  if (craftNotes.open && !craftNotes.contains(target)) {
    craftNotes.open = false
  }
})

document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach(btn => {
  btn.addEventListener('click', () => {
    if (state.isDipping) return
    setPressedGroup('[data-preset]', btn)
    applyPreset(btn.dataset.preset as PresetId, true)
  })
})

document.querySelectorAll<HTMLButtonElement>('[data-seal]').forEach(btn => {
  btn.addEventListener('click', () => {
    state.seal = btn.dataset.seal as SealText
    setPressedGroup('[data-seal]', btn)
    renderFan(null)
  })
})

dropSizeInput.addEventListener('input', updateDropSize)
dipDepthInput.addEventListener('input', updateDipDepth)
btnDip.addEventListener('click', startDipping)
btnUndo.addEventListener('click', undoWater)
btnRedo.addEventListener('click', redoWater)

btnRandomDrop.addEventListener('click', () => {
  if (state.isDipping) return
  pushUndo()
  const count = 3
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2
    const dist = Math.random() * 0.58
    const nx = Math.cos(ang) * dist
    const ny = Math.sin(ang) * dist
    const pigment = PIGMENTS[Math.floor(Math.random() * PIGMENTS.length)]
    const rNorm = (24 + Math.random() * 34) / 256
    ops.push(createDropOp(nx, ny, rNorm, pigment, state.dropSeed++ * 1.618))
    maybeBakeOverflow()
    if (i === count - 1) {
      const [cx, cy] = normToCanvas(nx, ny)
      const rPx = rNorm * HALF
      ripples.push({ x: cx, y: cy, r: rPx * 0.5, maxR: rPx + 92, life: 1 })
      soundFX.playDrop(rNorm * 256)
      renderWater(4)
      scheduleOverlay()
    }
  }
})

btnClearWater.addEventListener('click', () => {
  if (state.isDipping) return
  pushUndo()
  ops = []
  hasBaseTex = false
  ripples.length = 0
  document.querySelectorAll('[data-preset]').forEach(b => b.setAttribute('aria-pressed', 'false'))
  renderWater(4)
  renderOverlayFrame()
})

btnSetIcon.addEventListener('click', () => {
  if (!state.hasDipped || state.isDipping) return
  const webIcon = renderFanIconDataUrl(fanLayerCanvas, paperGrainCanvas, state, 180, { fillRatio: 0.78 })
  saveCustomIcon(webIcon, updateAppIconStatus)
  if (android) {
    const adaptiveIcon = renderFanIconDataUrl(fanLayerCanvas, paperGrainCanvas, state, 432, { fillRatio: 0.62 })
    pinAndroidIcon(adaptiveIcon, state.locale)
  } else if (import.meta.env.MODE === 'pages' && navigator.maxTouchPoints > 0) {
    showToast(t(state.locale, 'iconUpdatedIos'))
  } else {
    showToast(t(state.locale, 'iconUpdatedDesktop'))
  }
})

btnResetIcon.addEventListener('click', () => {
  clearCustomIcon(updateAppIconStatus)
  showToast(t(state.locale, 'iconResetDone'))
})

btnSave.addEventListener('click', () => {
  exportFanPng(fanLayerCanvas, paperGrainCanvas, state, state.locale)
  announce(state.locale === 'zh' ? '已开始下载 1536px 高清扇面 PNG' : 'Downloading 1536px PNG')
})

btnSound.addEventListener('click', () => {
  state.soundEnabled = !state.soundEnabled
  btnSound.setAttribute('aria-pressed', state.soundEnabled ? 'true' : 'false')
  syncHeaderIcons()
  if (state.soundEnabled) soundFX.playDrop(36)
})

btnLang.addEventListener('click', () => {
  state.locale = state.locale === 'zh' ? 'en' : 'zh'
  saveLocale(state.locale)
  applyLocale()
})

btnFullscreen.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {})
  } else {
    document.exitFullscreen?.().catch(() => {})
  }
})

document.addEventListener('fullscreenchange', syncHeaderIcons)

// 水盆指针交互
function getCanvasPos(e: PointerEvent): [number, number] {
  const rect = waterCanvas.getBoundingClientRect()
  return [
    (e.clientX - rect.left) * (SIZE / rect.width),
    (e.clientY - rect.top) * (SIZE / rect.height)
  ]
}

waterCanvas.addEventListener('pointerenter', () => {
  state.pointerInside = true
  scheduleOverlay()
})

waterCanvas.addEventListener('pointerleave', () => {
  state.pointerInside = false
  renderOverlayFrame()
})

waterCanvas.addEventListener('pointerdown', (e: PointerEvent) => {
  if (state.step !== 1 || state.isDipping || e.button !== 0) return
  if (dropperPopoverOpen) setDropperPopoverOpen(false)
  waterCanvas.setPointerCapture(e.pointerId)
  const [x, y] = getCanvasPos(e)
  if (Math.hypot(x - HALF, y - HALF) > BASIN_NORM_RADIUS * HALF + 6) return

  state.isPointerDown = true
  state.pointerInside = true
  state.pointerX = x
  state.pointerY = y
  state.lastX = x
  state.lastY = y

  pushUndo()
  const [nx, ny] = canvasToNorm(x, y)
  if (state.mode === 'drop') {
    const rNorm = state.dropRadius / 256
    ops.push(createDropOp(nx, ny, rNorm, state.pigment, state.dropSeed++ * 1.618))
    maybeBakeOverflow()
    const rPx = rNorm * HALF
    ripples.push({ x, y, r: rPx * 0.5, maxR: rPx + 92, life: 1 })
    soundFX.playDrop(state.dropRadius)
    renderWater(4)
    scheduleOverlay()
  } else if (state.mode === 'swirl') {
    ops.push(createVortexOp(nx, ny, 1.35))
    maybeBakeOverflow()
    renderWater(2)
  } else if (state.mode === 'wave') {
    waveStart = { x, y }
  }
  renderOverlayFrame()
})

waterCanvas.addEventListener('pointermove', (e: PointerEvent) => {
  const [x, y] = getCanvasPos(e)
  state.pointerX = x
  state.pointerY = y

  if (!state.isPointerDown || state.isDipping || state.step !== 1) {
    renderOverlayFrame()
    return
  }

  const [ax, ay] = canvasToNorm(state.lastX, state.lastY)
  const [bx, by] = canvasToNorm(x, y)
  const dxNorm = bx - ax
  const dyNorm = by - ay
  const distNorm = Math.hypot(dxNorm, dyNorm)

  if (state.mode === 'stir' && distNorm >= 0.026) {
    state.strokeAngle = Math.atan2(dyNorm, dxNorm)
    ops.push(createTineOp(ax, ay, bx, by))
    maybeBakeOverflow()
    renderWater(1)
    state.lastX = x
    state.lastY = y
  } else if (state.mode === 'comb' && distNorm >= 0.032) {
    state.strokeAngle = Math.atan2(dyNorm, dxNorm)
    ops.push(createCombOp(ax, ay, bx, by))
    maybeBakeOverflow()
    renderWater(1)
    state.lastX = x
    state.lastY = y
  } else if (state.mode === 'swirl' && distNorm >= 0.035) {
    const sign = dxNorm * by - dyNorm * bx >= 0 ? -1 : 1
    ops.push(createVortexOp(bx, by, sign * Math.min(1.15, distNorm * 8.5)))
    maybeBakeOverflow()
    renderWater(1)
    state.lastX = x
    state.lastY = y
  }
  renderOverlayFrame()
})

function endPointerStroke(): void {
  if (!state.isPointerDown) return
  if (state.mode === 'wave' && waveStart) {
    const dx = state.pointerX - waveStart.x
    const dy = state.pointerY - waveStart.y
    const distNorm = Math.hypot(dx, dy) / HALF
    const angle = distNorm > 0.03 ? Math.atan2(dy, dx) : 0
    const amp = distNorm > 0.03 ? Math.max(0.025, Math.min(0.11, distNorm * 0.22)) : 0.045
    ops.push(createWaveOp(angle, amp, 14.0, (state.dropSeed++ * 0.85) % (Math.PI * 2)))
    maybeBakeOverflow()
    renderWater(4)
    waveStart = null
  } else if (state.mode !== 'drop') {
    renderWater(4)
  }
  state.isPointerDown = false
}

waterCanvas.addEventListener('pointerup', endPointerStroke)
waterCanvas.addEventListener('pointercancel', endPointerStroke)

document.addEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    if (craftNotes.open) {
      craftNotes.open = false
      return
    }
    if (dropperPopoverOpen) {
      setDropperPopoverOpen(false)
      return
    }
  }
  if (!(e.ctrlKey || e.metaKey)) return
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
  if (e.key.toLowerCase() === 'z') {
    e.preventDefault()
    if (e.shiftKey) redoWater()
    else undoWater()
  }
})

// Build-time helper used by scripts/render-icons.mjs to produce default icons
// directly from the studio's real WebGL2 marbling + Canvas 2D fan renderer.
Object.assign(window, {
  __prepareDefaultIconFan(): void {
    ops = buildPresetOps('landscape')
    hasBaseTex = false
    state.activePreset = 'landscape'
    state.fanShape = 'round'
    state.dipStyle = 'sway'
    state.dipDepth = 100
    state.seal = '漆韵'

    const shapeId = SHAPE_IDS[state.fanShape]
    const styleId = STYLE_IDS[state.dipStyle]
    const sourceOpCount = ops.length
    pdCtx.clearRect(0, 0, SIZE, SIZE)
    if (glEngine.available) {
      glEngine.uploadPrevFan(preDipFanCanvas)
      glEngine.uploadOps(ops, sourceOpCount)
      glEngine.renderDipFan(sourceOpCount, false, shapeId, styleId, 1, 1, 4)
    } else {
      renderDipFanCPU(sourceOpCount, shapeId, styleId, 1, 1)
    }
    state.dipCount = 1
    state.hasDipped = true
    renderFan(null)
  },
  __captureStudioIcon(size: number, transparentBg = false, fillRatio?: number): string {
    return renderFanIconDataUrl(fanLayerCanvas, paperGrainCanvas, state, size, {
      transparentBg,
      fillRatio
    })
  }
})

// 启动初始化
loadWebFontsIfOnline()
applyAppIcon(getSavedCustomIcon(), updateAppIconStatus)
refreshOffline = import.meta.env.MODE === 'pages' ? setupOffline(() => state.locale) : undefined
syncHeaderIcons()
toolRackEl.style.setProperty('--active-pigment', state.pigment.hex)
applyLocale()
applyPreset('landscape', false)
renderFan(null)
updateHistoryButtons()
setStep(1)

connectAndroid(() => {
  if (craftNotes.open) {
    craftNotes.open = false
    return true
  }
  if (dropperPopoverOpen) {
    setDropperPopoverOpen(false)
    return true
  }
  if (state.isDipping) return true
  if (state.step === 3 && !state.hasDipped) {
    setStep(2)
    return true
  }
  if (state.step === 2) {
    setStep(1)
    return true
  }
  return false
}, () => state.locale)
