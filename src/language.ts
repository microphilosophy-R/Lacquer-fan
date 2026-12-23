import type { DipStyle, FanShape, Locale, ToolMode } from './model.ts'

export const STORAGE_KEY = 'lacquer-fan-locale'

export const MESSAGES = {
  zh: {
    pageTitle: '大漆浮韵 · 非遗漆扇交互体验',
    skipLink: '跳至主工作台',
    brandTitle: '大漆浮韵',
    sound: '音效',
    fullscreen: '全屏',
    craftNotes: '工艺说明',
    craftStep1: '第一步 · 调漆：在深色陶盆使用滴管、竹签、竹梳、旋棒与波板创作流纹，Lu-Jaffer 闭式同胚算法确保边缘锐利不发糊。',
    craftStep2: '第二步 · 择扇：挑选团扇、折扇或海棠扇，加盖朱文印章，切换时伴随微动效预览扇形轮廓。',
    craftStep3: '第三步 · 浸染：观察四种入水手法的动态轨迹与预期效果，调节入水深度后一键浸染，导出 1536px 高清成品图。',
    navStep1: '一 · 调漆',
    navStep2: '二 · 择扇',
    navStep3: '三 · 浸染',
    step1Eyebrow: '第 01 / 03 步',
    step1Heading: '调漆成纹',
    step2Eyebrow: '第 02 / 03 步',
    step2Heading: '择扇定形',
    step3Eyebrow: '第 03 / 03 步',
    step3Heading: '入水成扇',
    presetLabel: '预设纹样',
    presetLandscape: '千里江山',
    presetSunset: '丹霞落日',
    presetInk: '水墨烟雨',
    presetPorcelain: '青花瓷韵',
    undo: '撤销',
    redo: '重做',
    randomDrop: '随机点漆',
    clearWater: '换清水',
    nextToFan: '下一步 · 择扇 →',
    backToMarble: '← 返回调漆',
    nextToDip: '下一步 · 浸染 →',
    backToFan: '← 择扇',
    backToBasin: '返回补漆',
    newCraft: '制作新扇',
    dippedPrefix: '状态',
    dippedSuffix: '',
    fanReady: '素面待染',
    fanDipping: '入水浸染中...',
    fanCompleted: '已完成浸染，可保存或返回补漆',
    fanEmptyWater: '水盆为空，请先返回滴漆或选预设',
    dipButton: '开始浸染',
    clearFan: '换素扇',
    savePng: '保存高清 PNG',
    dropperColorHint: '点击滴管选色',
    closePopover: '收起',
    rackToolsLabel: '调漆工具',
    rackFansLabel: '扇面形制',
    rackDipsLabel: '入水手法',
    toolDropShort: '滴管',
    toolStirShort: '竹签',
    toolCombShort: '竹梳',
    toolSwirlShort: '旋棒',
    toolWaveShort: '波板',
    dropSizeLabel: '漆滴半径',
    paletteLabel: '传统矿物色',
    shapeRound: '团扇',
    shapeFold: '折扇',
    shapeBegonia: '海棠扇',
    shapeRoundDesc: '圆润丝绢团扇，搭配竹木长柄与垂穗流苏，最显舒朗流云层次。',
    shapeFoldDesc: '十六骨折扇，扇面带明暗褶皱与黄铜扇钉，纹理随折痕律动。',
    shapeBegoniaDesc: '四瓣海棠轮廓，曲径婉转，配红木细框尽显江南雅韵。',
    dipStraight: '直入直出',
    dipSway: 'Z字轻摇',
    dipRotate: '旋转入水',
    dipDiagonal: '斜角入水',
    dipStraightDesc: '层叠水平色带',
    dipSwayDesc: '流云山岚波纹',
    dipRotateDesc: '旋涡云花构图',
    dipDiagonalDesc: '斜浸留白意境',
    dipDepthLabel: '入水深度',
    depthFull: '全浸',
    depthPartial: '浅留白',
    depthWide: '大片留白',
    sealLabel: '朱文印款',
    sealNone: '无印',
    miniBasinLabel: '染前水纹缓存',
    miniBasinAction: '点此返回补漆',
    hintDrop: '点击水面滴入大漆',
    hintStir: '按住拖动，竹签拉出尖锋丝缕',
    hintComb: '按住拖动，五齿竹梳平行排拨',
    hintSwirl: '按住或滑动，Lamb-Oseen 旋涡',
    hintWave: '按住拖动，荡开正弦水波纹理',
    langToggleLabel: 'EN',
    langToggleAria: 'Switch to English',
    offlineStatusTitle: '离线使用与安装',
    offlineReady: '可离线使用',
    offlinePreparing: '离线准备中…',
    offlineOnlineOnly: '仅限联网',
    offlineGuideHeading: '离线工坊',
    offlineReadyMsg: '工坊与全部调漆着色器已保存在此设备上，可离线创作。',
    offlineLoadingMsg: '正在缓存工坊资源，请保持页面打开，准备时也可创作。',
    offlineFailedMsg: '缓存未完成，请检查网络连接和可用空间后重试。',
    offlineUnsupportedMsg: '此浏览器无法保存离线版，请尝试用 Safari 打开。',
    offlineRetry: '重新准备',
    offlineInstallIos: '在 iPhone 或 iPad 的 Safari 浏览器中，点「分享」→「添加到主屏幕」。如有「作为网页 App 打开」选项，请开启。首次从主屏幕打开时，请保持联网，直到显示「可离线使用」。',
    offlineSaveNote: '关闭前请将成品扇面保存为 PNG。重新打开时，水盆与扇面会重置。',
    exportSavedAndroid: '已保存到“图片 / Lacquer Fan”',
    exportFailedAndroid: '保存失败，请检查剩余空间。',
    exportStartingAndroid: '保存功能正在启动，请重试。',
    setAsIcon: '设为图标',
    appIconHeading: '应用图标',
    appIconDefaultDesc: '默认图标由本工坊实染生成。浸染完成后点「设为图标」，可将你的漆扇作品设为图标。',
    appIconCustomDesc: '当前已使用你的漆扇作品作为应用图标。',
    resetDefaultIcon: '恢复默认图标',
    iconUpdatedDesktop: '已将这把漆扇设为应用图标',
    iconUpdatedIos: '已设为图标！在 Safari 点「分享」→「添加到主屏幕」即可固定这把漆扇',
    iconResetDone: '已恢复默认漆扇图标',
    iconPinnedAndroid: '请在系统弹窗中确认，将这把漆扇固定到桌面',
    iconPinUnsupported: '当前桌面不支持动态快捷图标，已更新工坊内图标预览',
    iconPinFailed: '固定桌面图标失败，请重试'
  },
  en: {
    pageTitle: 'Lacquer Fan · Mathematical Marbling Studio',
    skipLink: 'Skip to main studio',
    brandTitle: 'Lacquer Fan',
    sound: 'Sound',
    fullscreen: 'Full screen',
    craftNotes: 'Craft notes',
    craftStep1: 'Step 1 · Marble: Sculpt floating pigment inside the dark basin using the dropper, stylus, comb, vortex rod, and wave paddle.',
    craftStep2: 'Step 2 · Fan: Pick a round, folding, or begonia fan silhouette and stamp your vermilion chop mark with tactile previews.',
    craftStep3: 'Step 3 · Dip: Preview animated dipping motions and expected patterns, dial immersion depth, dip onto silk, and export at 1536px.',
    navStep1: '1 · Marble',
    navStep2: '2 · Fan',
    navStep3: '3 · Dip',
    step1Eyebrow: 'Step 01 / 03',
    step1Heading: 'Marble Water',
    step2Eyebrow: 'Step 02 / 03',
    step2Heading: 'Choose Fan',
    step3Eyebrow: 'Step 03 / 03',
    step3Heading: 'Dip & Finish',
    presetLabel: 'Presets',
    presetLandscape: 'Blue Peaks',
    presetSunset: 'Sunset Glow',
    presetInk: 'Ink Rain',
    presetPorcelain: 'Porcelain',
    undo: 'Undo',
    redo: 'Redo',
    randomDrop: 'Random',
    clearWater: 'Clear',
    nextToFan: 'Next · Fan →',
    backToMarble: '← Marble',
    nextToDip: 'Next · Dip →',
    backToFan: '← Fan',
    backToBasin: 'Edit Basin',
    newCraft: 'New Fan',
    dippedPrefix: 'Status',
    dippedSuffix: '',
    fanReady: 'Ready to dip',
    fanDipping: 'Dipping...',
    fanCompleted: 'Finished. Save PNG or restore basin',
    fanEmptyWater: 'Basin is empty. Return to add pigment.',
    dipButton: 'Dip Fan',
    clearFan: 'Blank Fan',
    savePng: 'Save PNG',
    dropperColorHint: 'Tap dropper for color',
    closePopover: 'Close',
    rackToolsLabel: 'Marbling tools',
    rackFansLabel: 'Fan silhouettes',
    rackDipsLabel: 'Dipping techniques',
    toolDropShort: 'Drop',
    toolStirShort: 'Stylus',
    toolCombShort: 'Comb',
    toolSwirlShort: 'Vortex',
    toolWaveShort: 'Wave',
    dropSizeLabel: 'Drop radius',
    paletteLabel: 'Mineral pigments',
    shapeRound: 'Round',
    shapeFold: 'Folding',
    shapeBegonia: 'Begonia',
    shapeRoundDesc: 'Classic circular silk fan with walnut handle and silk tassel, ideal for sweeping clouds.',
    shapeFoldDesc: '16-rib pleated folding fan with brass rivet, weaving pigment across alternating folds.',
    shapeBegoniaDesc: 'Four-lobed Jiangnan begonia contour framed in dark rosewood for delicate balance.',
    dipStraight: 'Straight',
    dipSway: 'Z-Sway',
    dipRotate: 'Rotate',
    dipDiagonal: 'Diagonal',
    dipStraightDesc: 'Calm layered bands',
    dipSwayDesc: 'Flowing cloud waves',
    dipRotateDesc: 'Blooming spiral swirl',
    dipDiagonalDesc: 'Angled whitespace',
    dipDepthLabel: 'Immersion depth',
    depthFull: 'Full',
    depthPartial: 'Light margin',
    depthWide: 'Wide margin',
    sealLabel: 'Vermilion chop',
    sealNone: 'None',
    miniBasinLabel: 'Pre-dip cache',
    miniBasinAction: 'Tap to restore',
    hintDrop: 'Click water to drop lacquer',
    hintStir: 'Drag to pull sharp stylus filaments',
    hintComb: 'Drag to comb five parallel tines',
    hintSwirl: 'Click or drag a Lamb-Oseen vortex',
    hintWave: 'Drag to ripple a sinusoidal wave',
    langToggleLabel: '中文',
    langToggleAria: '切换到简体中文',
    offlineStatusTitle: 'Offline access and installation',
    offlineReady: 'Ready offline',
    offlinePreparing: 'Preparing…',
    offlineOnlineOnly: 'Online only',
    offlineGuideHeading: 'Offline studio',
    offlineReadyMsg: 'The studio and marbling engine are saved on this device and work offline.',
    offlineLoadingMsg: 'Keep this page open while resources download. You can start marbling now.',
    offlineFailedMsg: 'The download did not finish. Check your connection and storage, then try again.',
    offlineUnsupportedMsg: 'This browser cannot store the offline edition. Try opening this page in Safari.',
    offlineRetry: 'Try again',
    offlineInstallIos: 'On iPhone or iPad, open Safari’s Share menu and choose Add to Home Screen. Turn on Open as Web App if shown. Open the new icon while connected and wait for “Ready offline”.',
    offlineSaveNote: 'Save your finished fan as a PNG before closing. Each new session starts fresh.',
    exportSavedAndroid: 'Saved to Pictures / Lacquer Fan',
    exportFailedAndroid: 'Could not save PNG. Check free space.',
    exportStartingAndroid: 'Save is starting up. Try again.',
    setAsIcon: 'Use as Icon',
    appIconHeading: 'App icon',
    appIconDefaultDesc: 'Default icon rendered by this studio. After dipping, tap “Use as Icon” to make your fan the app icon.',
    appIconCustomDesc: 'Currently using your handcrafted lacquer fan as the app icon.',
    resetDefaultIcon: 'Restore default',
    iconUpdatedDesktop: 'Set this lacquer fan as your app icon',
    iconUpdatedIos: 'Icon updated! In Safari, tap Share → Add to Home Screen to pin this fan.',
    iconResetDone: 'Restored default lacquer fan icon',
    iconPinnedAndroid: 'Confirm the system prompt to pin this fan to your Home Screen',
    iconPinUnsupported: 'This launcher does not support pinned shortcuts; updated in-app preview',
    iconPinFailed: 'Could not pin Home Screen icon. Try again.'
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

export function fanDescKey(shape: FanShape): MessageKey {
  if (shape === 'round') return 'shapeRoundDesc'
  if (shape === 'fold') return 'shapeFoldDesc'
  return 'shapeBegoniaDesc'
}

export function dipDescKey(style: DipStyle): MessageKey {
  if (style === 'straight') return 'dipStraightDesc'
  if (style === 'sway') return 'dipSwayDesc'
  if (style === 'rotate') return 'dipRotateDesc'
  return 'dipDiagonalDesc'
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
