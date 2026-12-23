export const SIZE = 1024
export const HALF = SIZE / 2
export const BASIN_NORM_RADIUS = 0.985
export const MAX_OPS = 512
export const BAKE_THRESHOLD = 460
export const BAKE_BATCH = 300
export const MAX_UNDO = 40
export const DIAG_ANGLE = (28 * Math.PI) / 180
export const DIAG_SIN = Math.sin(DIAG_ANGLE)
export const DIAG_COS = Math.cos(DIAG_ANGLE)

export const OP_DROP = 1
export const OP_TINE = 2
export const OP_COMB = 3
export const OP_VORTEX = 4
export const OP_WAVE = 5
export const OP_DIP = 6

export type StepId = 1 | 2 | 3
export type ToolMode = 'drop' | 'stir' | 'comb' | 'swirl' | 'wave'
export type FanShape = 'round' | 'fold' | 'begonia'
export type DipStyle = 'straight' | 'sway' | 'rotate' | 'diagonal'
export type PresetId = 'landscape' | 'sunset' | 'ink' | 'porcelain'
export type SealText = 'none' | '清风' | '漆韵' | '云水' | '自在'
export type Locale = 'zh' | 'en'

export const SHAPE_IDS: Record<FanShape, number> = {
  round: 0,
  fold: 1,
  begonia: 2
}

export const STYLE_IDS: Record<DipStyle, number> = {
  straight: 0,
  sway: 1,
  rotate: 2,
  diagonal: 3
}

export interface Pigment {
  readonly id: string
  readonly name: string
  readonly enName: string
  readonly hex: string
  readonly note: string
  readonly enNote: string
  readonly metallic: boolean
}

export interface MarblingOp {
  readonly r0: [number, number, number, number]
  readonly r1: [number, number, number, number]
}

export interface HistorySnapshot {
  readonly ops: MarblingOp[]
  readonly hasBaseTex: boolean
}

export interface FanBounds {
  readonly yMin: number
  readonly yMax: number
  readonly dMin: number
  readonly dMax: number
}

export interface DipOverlayState {
  readonly scanProgress: number
}

export interface Ripple {
  x: number
  y: number
  r: number
  maxR: number
  life: number
}

export interface AppState {
  step: StepId
  mode: ToolMode
  pigment: Pigment
  dropRadius: number
  fanShape: FanShape
  dipStyle: DipStyle
  dipDepth: number
  seal: SealText
  dipCount: number
  hasDipped: boolean
  activePreset: PresetId
  isDipping: boolean
  isPointerDown: boolean
  pointerInside: boolean
  pointerX: number
  pointerY: number
  lastX: number
  lastY: number
  strokeAngle: number
  dropSeed: number
  soundEnabled: boolean
  locale: Locale
}

export const PIGMENTS: readonly Pigment[] = [
  { id: 'azurite', name: '石青', enName: 'Azurite', hex: '#285E74', note: '矿物质青蓝', enNote: 'Mineral cyan-blue', metallic: false },
  { id: 'malachite', name: '翠微', enName: 'Malachite', hex: '#447C68', note: '苍翠山岚', enNote: 'Verdant mist green', metallic: false },
  { id: 'gamboge', name: '藤黄', enName: 'Gamboge', hex: '#E3AE2A', note: '明润暖黄', enNote: 'Warm resin yellow', metallic: false },
  { id: 'cinnabar', name: '朱砂', enName: 'Cinnabar', hex: '#C63D34', note: '丹红正色', enNote: 'Pure vermilion red', metallic: false },
  { id: 'carmine', name: '胭脂', enName: 'Carmine', hex: '#A43952', note: '深绯晚霞', enNote: 'Deep sunset rose', metallic: false },
  { id: 'indigo', name: '黛蓝', enName: 'Indigo', hex: '#1E3557', note: '夜幕深靛', enNote: 'Night-sky indigo', metallic: false },
  { id: 'ochre', name: '赭石', enName: 'Ochre', hex: '#9A5A3A', note: '古朴暖棕', enNote: 'Warm earthy brown', metallic: false },
  { id: 'soot', name: '松烟', enName: 'Pine Soot', hex: '#242629', note: '沉静墨黑', enNote: 'Quiet ink black', metallic: false },
  { id: 'moonwhite', name: '月白', enName: 'Moon White', hex: '#ECECE6', note: '清雅留白', enNote: 'Soft porcelain white', metallic: false },
  { id: 'goldleaf', name: '泥金', enName: 'Gold Leaf', hex: '#D8B65C', note: '金箔微光', enNote: 'Shimmering gold leaf', metallic: true }
]

export function hexToRgbNorm(hex: string): [number, number, number] {
  const v = parseInt(hex.slice(1), 16)
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]
}

export function sparkleHash(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) | 0
  n = (n ^ (n >> 13)) * 1274126177
  return ((n ^ (n >> 16)) >>> 0) / 4294967295
}

export function canvasToNorm(x: number, y: number): [number, number] {
  return [(x / SIZE) * 2 - 1, (y / SIZE) * 2 - 1]
}

export function normToCanvas(nx: number, ny: number): [number, number] {
  return [(nx + 1) * HALF, (ny + 1) * HALF]
}

export function cloneOps(list: readonly MarblingOp[]): MarblingOp[] {
  return list.map(op => ({
    r0: [op.r0[0], op.r0[1], op.r0[2], op.r0[3]],
    r1: [op.r1[0], op.r1[1], op.r1[2], op.r1[3]]
  }))
}
