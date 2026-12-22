import type { Locale, ToolMode } from './model.ts'

export const STORAGE_KEY = 'lacquer-fan-locale'

export const MESSAGES = {
  zh: {
    pageTitle: '大漆浮韵 · 非遗漆扇交互体验',
    skipLink: '跳至主工作台',
    brandTitle: '大漆浮韵',
    brandSubtitle: '点漆成纹，入水成扇',
    sound: '音效',
    fullscreen: '全屏',
    craftNotes: '工艺说明',
    craftStep1: '闭式保面积点彩：基于 Lu-Jaffer 闭式保面积同胚算法，在深色陶盆水面解析逆向追踪每一滴大漆，色界锐利不发糊。',
    craftStep2: '拨纹与涡流：支持竹签细拨、五齿竹梳、Lamb-Oseen 粘性旋涡与荡水波纹，多次操作仍保持清晰轮廓。',
    craftStep3: '水转印浸染：选择扇形、入水手法与深度后点击“开始浸染”。扇面扫过处按真实轮廓消耗漆膜，可多次复染叠加。',
    craftStep4: '钤印存珍：加盖朱文印章落款，一键导出 1536px 高清宣纸装裱成品图。',
    basinHeading: '一 · 调漆水盆',
    fanHeading: '二 · 扇面浸染',
    presetLandscape: '千里江山',
    presetSunset: '丹霞落日',
    presetInk: '水墨烟雨',
    presetPorcelain: '青花瓷韵',
    undo: '撤销',
    redo: '重做',
    randomDrop: '随机点漆',
    clearWater: '换一盆清水',
    dippedPrefix: '已浸染',
    dippedSuffix: '次',
    fanReady: '素面待染',
    fanDipping: '入水浸染中...',
    fanEmptyWater: '水盆为空，请先滴漆或选预设',
    dipButton: '开始浸染',
    clearFan: '换一把素扇',
    savePng: '保存高清扇面',
    colWater: '水面技法',
    modeLabel: '笔触工具',
    modeDrop: '滴漆',
    modeStir: '竹签细拨',
    modeComb: '竹梳排拨',
    modeSwirl: '旋涡轻搅',
    modeWave: '荡水波纹',
    dropSizeLabel: '漆滴半径',
    paletteLabel: '传统矿物色',
    colFan: '扇面与入水',
    shapeLabel: '扇面形制',
    shapeRound: '团扇',
    shapeFold: '折扇',
    shapeBegonia: '海棠扇',
    dipLabel: '入水手法',
    dipStraight: '直入直出',
    dipSway: 'Z字轻摇',
    dipRotate: '旋转入水',
    dipDiagonal: '斜角入水',
    dipDepthLabel: '入水深度',
    depthFull: '全浸',
    depthPartial: '浅留白',
    depthWide: '大片留白',
    colSeal: '落款印章',
    sealLabel: '朱文印款',
    sealNone: '无印',
    craftTip: '多次入水可叠加通透层次。仅扇面实际浸入区域会粘走水面漆膜，扇外余漆完整留存，便于继续创作或换扇复染。',
    shortcuts: '快捷键：Ctrl + Z 撤销，Ctrl + Shift + Z 重做',
    footerText: 'Lu-Jaffer 闭式保面积同胚 · Lamb-Oseen 粘性涡流 · 水转印浸染与漆膜消耗 · 1024px 解析超采样',
    hintDrop: '点击水面滴入大漆',
    hintStir: '按住拖动，竹签闭式尖锋拉丝',
    hintComb: '按住拖动，五齿竹梳平行排拨',
    hintSwirl: '按住或滑动，Lamb-Oseen 粘性旋涡',
    hintWave: '按住拖动，荡开正弦水波纹理',
    langToggleLabel: 'EN',
    langToggleAria: 'Switch to English'
  },
  en: {
    pageTitle: 'Lacquer Fan · Mathematical Marbling Studio',
    skipLink: 'Skip to main studio',
    brandTitle: 'Lacquer Fan',
    brandSubtitle: 'Drop, marble, and dip onto silk',
    sound: 'Sound',
    fullscreen: 'Full screen',
    craftNotes: 'Craft notes',
    craftStep1: 'Area-preserving drops: Lu-Jaffer closed-form homeomorphisms trace every pixel backward in WebGL2 for razor-sharp pigment boundaries.',
    craftStep2: 'Combs & vortices: Sculpt with a stylus, 5-tine bamboo comb, Lamb-Oseen viscous vortex, and sinusoidal wave without blurring.',
    craftStep3: 'Hydrographic dipping: Pick a fan silhouette, technique, and depth. Only immersed pixels deplete the floating lacquer film.',
    craftStep4: 'Seal & export: Stamp a vermilion chop mark and export a 1536px gallery-framed PNG.',
    basinHeading: '1 · Marbling Basin',
    fanHeading: '2 · Fan Immersion',
    presetLandscape: 'Blue Peaks',
    presetSunset: 'Sunset Glow',
    presetInk: 'Ink Rain',
    presetPorcelain: 'Porcelain',
    undo: 'Undo',
    redo: 'Redo',
    randomDrop: 'Random Drops',
    clearWater: 'Clear Water',
    dippedPrefix: 'Dipped',
    dippedSuffix: '×',
    fanReady: 'Ready to dip',
    fanDipping: 'Dipping...',
    fanEmptyWater: 'Basin is empty. Add pigment or pick a preset.',
    dipButton: 'Dip Fan',
    clearFan: 'New Blank Fan',
    savePng: 'Save PNG',
    colWater: 'Water Craft',
    modeLabel: 'Tool',
    modeDrop: 'Drop',
    modeStir: 'Stylus',
    modeComb: 'Comb',
    modeSwirl: 'Vortex',
    modeWave: 'Wave',
    dropSizeLabel: 'Drop radius',
    paletteLabel: 'Mineral pigments',
    colFan: 'Fan & Dipping',
    shapeLabel: 'Silhouette',
    shapeRound: 'Round',
    shapeFold: 'Folding',
    shapeBegonia: 'Begonia',
    dipLabel: 'Technique',
    dipStraight: 'Straight',
    dipSway: 'Sway',
    dipRotate: 'Rotate',
    dipDiagonal: 'Diagonal',
    dipDepthLabel: 'Immersion depth',
    depthFull: 'Full',
    depthPartial: 'Light margin',
    depthWide: 'Wide margin',
    colSeal: 'Seal Stamp',
    sealLabel: 'Vermilion chop',
    sealNone: 'None',
    craftTip: 'Dip repeatedly to layer translucent depth. Only the immersed fan area lifts lacquer from the basin, preserving surrounding film for re-dipping.',
    shortcuts: 'Shortcuts: Ctrl + Z Undo, Ctrl + Shift + Z Redo',
    footerText: 'Lu-Jaffer Homeomorphism · Lamb-Oseen Vortex · Hydrographic Film Depletion · 1024px Supersampled',
    hintDrop: 'Click water to drop lacquer',
    hintStir: 'Drag to pull sharp stylus filaments',
    hintComb: 'Drag to comb five parallel tines',
    hintSwirl: 'Click or drag a Lamb-Oseen vortex',
    hintWave: 'Drag to ripple a sinusoidal wave',
    langToggleLabel: '中文',
    langToggleAria: '切换到简体中文'
  }
} as const

export type MessageKey = keyof typeof MESSAGES.zh

export function t(locale: Locale, key: MessageKey): string {
  return MESSAGES[locale][key]
}

export function modeHint(locale: Locale, mode: ToolMode): string {
  if (mode === 'drop') return t(locale, 'hintDrop')
  if (mode === 'stir') return t(locale, 'hintStir')
  if (mode === 'comb') return t(locale, 'hintComb')
  if (mode === 'swirl') return t(locale, 'hintSwirl')
  return t(locale, 'hintWave')
}

export function detectInitialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'zh' || saved === 'en') return saved
  } catch {
    // ignore storage failures
  }
  if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('en')) {
    return 'en'
  }
  return 'zh'
}

export function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    // ignore storage failures
  }
}
