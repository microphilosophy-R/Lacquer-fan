import { DIAG_ANGLE, HALF, SHAPE_IDS, SIZE, type DipStyle, type FanShape, type ToolMode } from './model.ts'
import { FAN_BOUNDS } from './geometry.ts'

export type HeaderIconName = 'wave' | 'mute' | 'expand' | 'shrink' | 'help' | 'close' | 'check' | 'save'

const HEADER_ICON_PATHS: Record<HeaderIconName, string> = {
  wave: 'M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4',
  mute: 'M3 10v4m4-8v11m5-6v10m0-18v3m5 1v4m4-1v4M2 2l20 20',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  shrink: 'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9.5 9.25a2.55 2.55 0 1 1 4.1 2.05Q12 12.3 12 13.6M12 16.7h.01',
  close: 'M5 5l14 14M19 5 5 19',
  check: 'M5 13l4 4L19 7',
  save: 'M12 4v11m-4-4 4 4 4-4M5 19h14'
}

export function headerIcon(name: HeaderIconName): string {
  return `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${HEADER_ICON_PATHS[name]}" /></svg>`
}

// Vertical tactile tool illustrations inspired by traditional marbling & lacquer implements.
export function toolSvg(mode: ToolMode): string {
  if (mode === 'drop') {
    return `<svg viewBox="0 0 64 168" aria-hidden="true">
      <rect x="20" y="14" width="24" height="32" rx="12" fill="var(--active-pigment, #285E74)" stroke="#3e362c" stroke-opacity="0.35" stroke-width="1.4" />
      <rect x="24" y="18" width="6" height="20" rx="3" fill="#fffdf8" opacity="0.38" />
      <rect x="17" y="42" width="30" height="8" rx="3" fill="#c9a659" stroke="#6b5122" stroke-opacity="0.38" stroke-width="1" />
      <path d="M24 50H40L37 122L32 138L27 122Z" fill="#f7f4ec" stroke="#6c6252" stroke-width="1.9" stroke-linejoin="round" />
      <path d="M27 84H37L35 121L32 132L29 121Z" fill="var(--active-pigment, #285E74)" stroke="#3e362c" stroke-opacity="0.2" stroke-width="0.9" />
      <rect x="28" y="54" width="3" height="60" rx="1.5" fill="#fffdf8" opacity="0.72" />
      <path class="drop-bead" d="M32 142C32 142 39 152 39 157A7 7 0 1 1 25 157C25 152 32 142 32 142Z" fill="var(--active-pigment, #285E74)" stroke="#2b2620" stroke-opacity="0.28" stroke-width="1.1" />
    </svg>`
  }
  if (mode === 'stir') {
    return `<svg viewBox="0 0 64 168" aria-hidden="true">
      <path d="M26 16Q32 10 38 16L36 118L32 158L28 118Z" fill="#a5794d" stroke="#5d4026" stroke-width="1.6" stroke-linejoin="round" />
      <path d="M29 18H32L31.5 130H29.5Z" fill="#c89e72" opacity="0.55" />
      <rect x="26.5" y="40" width="11" height="3.5" rx="1.5" fill="#6f4d2e" opacity="0.6" />
      <rect x="27" y="76" width="10" height="3.5" rx="1.5" fill="#6f4d2e" opacity="0.6" />
      <path d="M29.4 134L32 158L34.6 134Z" fill="#2c3e4c" />
    </svg>`
  }
  if (mode === 'comb') {
    return `<svg viewBox="0 0 64 168" aria-hidden="true">
      <path d="M26 14H38L36 92H28Z" fill="#9a6e43" stroke="#5a3d23" stroke-width="1.6" stroke-linejoin="round" />
      <path d="M10 92Q32 84 54 92V108H10Z" fill="#b78a5d" stroke="#5a3d23" stroke-width="1.6" stroke-linejoin="round" />
      <g fill="#d1ab7c" stroke="#5a3d23" stroke-width="1.3">
        <rect x="12" y="108" width="4" height="44" rx="2" />
        <rect x="21" y="108" width="4" height="47" rx="2" />
        <rect x="30" y="108" width="4" height="49" rx="2" />
        <rect x="39" y="108" width="4" height="47" rx="2" />
        <rect x="48" y="108" width="4" height="44" rx="2" />
      </g>
      <path d="M11 98Q32 92 53 98" fill="none" stroke="#f5e3c2" stroke-width="1.6" opacity="0.6" />
    </svg>`
  }
  if (mode === 'swirl') {
    return `<svg viewBox="0 0 64 168" aria-hidden="true">
      <path d="M25 18Q32 10 39 18L36 122H28Z" fill="#70513b" stroke="#473121" stroke-width="1.6" stroke-linejoin="round" />
      <rect x="27" y="114" width="10" height="8" rx="2" fill="#c9a659" />
      <circle cx="32" cy="134" r="7.5" fill="#447c68" stroke="#2c5345" stroke-width="1.5" />
      <g class="tool-swirl-ring" transform-origin="32 134">
        <path d="M32 120A14 14 0 1 1 18 134" fill="none" stroke="#3d6b66" stroke-width="2" stroke-linecap="round" />
        <path d="M32 155A21 21 0 0 1 11 134" fill="none" stroke="#3d6b66" stroke-width="1.6" stroke-linecap="round" opacity="0.65" />
        <path d="M32 113A21 21 0 0 1 53 134" fill="none" stroke="#3d6b66" stroke-width="1.6" stroke-linecap="round" opacity="0.65" />
      </g>
    </svg>`
  }
  return `<svg viewBox="0 0 64 168" aria-hidden="true">
    <path d="M27 16H37L36 96H28Z" fill="#8b6340" stroke="#533821" stroke-width="1.6" />
    <path d="M12 96Q32 88 52 96V128Q42 134 32 128Q22 122 12 128Z" fill="#b4895d" stroke="#533821" stroke-width="1.6" stroke-linejoin="round" />
    <g class="tool-wave-lines" fill="none" stroke="#285e74" stroke-width="2" stroke-linecap="round">
      <path d="M10 140Q18 134 26 140T42 140T54 140" />
      <path d="M10 151Q18 145 26 151T42 151T54 151" opacity="0.62" />
    </g>
  </svg>`
}

// Visual fan cards with inner animated groups for hover/selection micro-animations.
export function fanSvg(shape: FanShape): string {
  if (shape === 'round') {
    return `<svg viewBox="0 0 120 120" aria-hidden="true">
      <g class="fan-anim-round" transform-origin="60 104">
        <rect x="57.5" y="79" width="5" height="27" rx="2" fill="#7c5636" />
        <rect x="56.5" y="80" width="7" height="3.5" rx="1" fill="#c9a659" />
        <circle cx="60" cy="108" r="2.2" fill="none" stroke="#a8362e" stroke-width="1.3" />
        <path d="M60 110L57.5 117M60 110L60 118M60 110L62.5 117" stroke="#b43e33" stroke-width="1.1" stroke-linecap="round" />
        <circle cx="60" cy="45" r="35" fill="#f7f3e8" stroke="#6f4e32" stroke-width="2.6" />
        <circle cx="60" cy="45" r="32" fill="none" stroke="#285e74" stroke-opacity="0.16" stroke-width="0.9" />
        <path d="M36 46Q48 34 60 44T84 40" fill="none" stroke="#447c68" stroke-opacity="0.4" stroke-width="2.2" stroke-linecap="round" />
        <path d="M40 58Q54 50 70 57" fill="none" stroke="#285e74" stroke-opacity="0.28" stroke-width="1.8" stroke-linecap="round" />
        <rect x="70" y="54" width="7" height="7" rx="1" fill="#b9372c" />
      </g>
    </svg>`
  }
  if (shape === 'fold') {
    return `<svg viewBox="0 0 120 120" aria-hidden="true">
      <g class="fan-anim-fold" transform-origin="60 98">
        <path d="M12 46A56 56 0 0 1 108 46L78 76A22 22 0 0 0 42 76Z" fill="#f7f3e8" stroke="#c0b49e" stroke-width="1.5" />
        <g stroke="#7c5636" stroke-width="1.1" opacity="0.48">
          <line x1="60" y1="98" x2="22" y2="38" />
          <line x1="60" y1="98" x2="34" y2="28" />
          <line x1="60" y1="98" x2="47" y2="22" />
          <line x1="60" y1="98" x2="60" y2="20" />
          <line x1="60" y1="98" x2="73" y2="22" />
          <line x1="60" y1="98" x2="86" y2="28" />
          <line x1="60" y1="98" x2="98" y2="38" />
        </g>
        <path d="M60 98L12 46M60 98L108 46" stroke="#5b3f27" stroke-width="2.8" stroke-linecap="round" />
        <path d="M27 49Q45 36 60 44T93 48" fill="none" stroke="#285e74" stroke-opacity="0.35" stroke-width="2.2" stroke-linecap="round" />
        <circle cx="60" cy="98" r="5" fill="#533822" />
        <circle cx="60" cy="98" r="2.4" fill="#d3b060" />
        <rect x="78" y="47" width="6.5" height="6.5" rx="1" fill="#b9372c" />
      </g>
    </svg>`
  }
  return `<svg viewBox="0 0 120 120" aria-hidden="true">
    <g class="fan-anim-begonia" transform-origin="60 104">
      <rect x="57.5" y="77" width="5" height="29" rx="2" fill="#7c5636" />
      <rect x="56.5" y="78" width="7" height="3.5" rx="1" fill="#c9a659" />
      <circle cx="60" cy="108" r="2.2" fill="none" stroke="#a8362e" stroke-width="1.3" />
      <path d="M60 110L57.5 117M60 110L60 118M60 110L62.5 117" stroke="#b43e33" stroke-width="1.1" stroke-linecap="round" />
      <path d="M60 12C72 6 88 14 91 28C101 38 100 56 89 65C84 78 68 83 60 77C52 83 36 78 31 65C20 56 19 38 29 28C32 14 48 6 60 12Z" fill="#f7f3e8" stroke="#6f4e32" stroke-width="2.5" stroke-linejoin="round" />
      <path d="M35 46Q48 33 61 44T86 43" fill="none" stroke="#a43952" stroke-opacity="0.34" stroke-width="2.1" stroke-linecap="round" />
      <path d="M40 57Q56 49 74 58" fill="none" stroke="#e3ae2a" stroke-opacity="0.45" stroke-width="1.8" stroke-linecap="round" />
      <rect x="70" y="53" width="6.5" height="6.5" rx="1" fill="#b9372c" />
    </g>
  </svg>`
}

// Animated mini-demo showing motion entering water + expected marbled result swatch.
export function dipDemoSvg(style: DipStyle): string {
  const animClass = `dip-motion-${style}`
  const resultSwatch = style === 'straight'
    ? `<rect x="72" y="14" width="38" height="38" rx="19" fill="#285e74" />
       <clipPath id="res-clip-straight"><circle cx="91" cy="33" r="19" /></clipPath>
       <g clip-path="url(#res-clip-straight)">
         <rect x="72" y="18" width="38" height="7" fill="#447c68" />
         <rect x="72" y="29" width="38" height="6" fill="#ecece6" />
         <rect x="72" y="39" width="38" height="5" fill="#e3ae2a" />
       </g>`
    : style === 'sway'
      ? `<clipPath id="res-clip-sway"><circle cx="91" cy="33" r="19" /></clipPath>
         <rect x="72" y="14" width="38" height="38" rx="19" fill="#285e74" />
         <g clip-path="url(#res-clip-sway)" fill="none" stroke-width="4.2" stroke-linecap="round">
           <path d="M68 21Q79 14 91 22T114 20" stroke="#447c68" />
           <path d="M68 32Q79 25 91 33T114 31" stroke="#ecece6" />
           <path d="M68 43Q79 36 91 44T114 42" stroke="#e3ae2a" />
         </g>`
      : style === 'rotate'
        ? `<clipPath id="res-clip-rotate"><circle cx="91" cy="33" r="19" /></clipPath>
           <rect x="72" y="14" width="38" height="38" rx="19" fill="#1e3557" />
           <g clip-path="url(#res-clip-rotate)" fill="none" stroke-linecap="round">
             <path d="M91 33m-3 0a3 3 0 1 0 6 0a6 6 0 1 0 -12 0a10 10 0 1 0 20 0a14 14 0 1 0 -28 0" stroke="#ecece6" stroke-width="2.4" />
             <path d="M91 33m-5 2a5 5 0 1 1 10 -4a9 9 0 1 1 -18 6" stroke="#e3ae2a" stroke-width="2.1" />
           </g>`
        : `<clipPath id="res-clip-diag"><circle cx="91" cy="33" r="19" /></clipPath>
           <rect x="72" y="14" width="38" height="38" rx="19" fill="#f7f3e8" stroke="#cfc6b4" stroke-width="1" />
           <g clip-path="url(#res-clip-diag)">
             <path d="M65 20L116 47L116 60L65 60Z" fill="#285e74" />
             <path d="M65 29L116 56" fill="none" stroke="#447c68" stroke-width="4.5" />
             <path d="M65 37L110 60" fill="none" stroke="#e3ae2a" stroke-width="3.2" />
           </g>`

  return `<svg viewBox="0 0 120 64" aria-hidden="true">
    <rect x="6" y="34" width="52" height="22" rx="4" fill="#1f2832" />
    <path d="M6 36Q19 32 32 36T58 36" fill="none" stroke="#7fb0be" stroke-width="1.6" />
    <g class="dip-mini-fan ${animClass}" transform-origin="32 28">
      <circle cx="32" cy="24" r="11" fill="#f7f3e8" stroke="#6f4e32" stroke-width="1.6" />
      <rect x="30.8" y="35" width="2.4" height="9" rx="1" fill="#6f4e32" />
    </g>
    <path d="M6 34H58V52Q58 56 54 56H10Q6 56 6 52Z" fill="#285e74" opacity="0.24" />
    <path d="M62 33H68M66 30L69 33L66 36" fill="none" stroke="#7a746a" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
    ${resultSwatch}
    <circle cx="91" cy="33" r="19" fill="none" stroke="#6f4e32" stroke-width="1.4" opacity="0.7" />
  </svg>`
}

// Delicate animated guide preview rendered onto #fanPreviewOverlay in Step 3 before dipping.
export function drawDipGuidePreview(
  ctx: CanvasRenderingContext2D,
  shape: FanShape,
  style: DipStyle,
  depthPercent: number,
  timeSec: number
): void {
  ctx.clearRect(0, 0, SIZE, SIZE)
  const shapeId = SHAPE_IDS[shape]
  const b = FAN_BOUNDS[shapeId]
  const depthRatio = depthPercent / 100
  const phase = (timeSec * 0.45) % 1

  ctx.save()
  // Soft translucent waterline sweep showing planned immersion range and motion direction
  if (style === 'diagonal') {
    const sVal = b.dMin + (b.dMax - b.dMin) * depthRatio
    const sSweep = b.dMin + (sVal - b.dMin) * phase
    const sPx = sSweep * HALF
    ctx.translate(HALF, HALF)
    ctx.rotate(-DIAG_ANGLE)

    // Final depth boundary line
    const limitPx = sVal * HALF
    ctx.strokeStyle = 'rgba(179, 57, 43, 0.55)'
    ctx.lineWidth = 3
    ctx.setLineDash([12, 10])
    ctx.beginPath()
    ctx.moveTo(-420, limitPx)
    ctx.lineTo(420, limitPx)
    ctx.stroke()

    // Animated advancing guide wave
    ctx.setLineDash([])
    ctx.strokeStyle = 'rgba(61, 107, 102, 0.72)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(-360, sPx)
    ctx.lineTo(360, sPx)
    ctx.stroke()

    // Direction arrow
    ctx.fillStyle = 'rgba(61, 107, 102, 0.75)'
    ctx.beginPath()
    ctx.moveTo(0, sPx + 24)
    ctx.lineTo(-14, sPx + 4)
    ctx.lineTo(14, sPx + 4)
    ctx.closePath()
    ctx.fill()
  } else {
    const yStart = (b.yMin + 1) * HALF
    const yLimit = (b.yMin + (b.yMax - b.yMin) * depthRatio + 1) * HALF
    const yCurr = yStart + (yLimit - yStart) * phase

    // Final depth margin line
    ctx.strokeStyle = 'rgba(179, 57, 43, 0.5)'
    ctx.lineWidth = 3
    ctx.setLineDash([12, 10])
    ctx.beginPath()
    ctx.moveTo(120, yLimit)
    ctx.lineTo(SIZE - 120, yLimit)
    ctx.stroke()

    // Technique trajectory curve
    ctx.setLineDash([8, 8])
    ctx.strokeStyle = 'rgba(61, 107, 102, 0.6)'
    ctx.lineWidth = 3.2
    ctx.beginPath()
    const steps = 40
    for (let i = 0; i <= steps; i++) {
      const p = i / steps
      const yy = yStart + (yLimit - yStart) * p
      let xx = HALF
      if (style === 'sway') {
        xx = HALF + Math.sin(p * Math.PI * 5.5) * 68
      } else if (style === 'rotate') {
        const ang = p * 1.15
        xx = HALF + Math.sin(ang) * 110
      }
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()

    // Animated moving marker along trajectory
    ctx.setLineDash([])
    let mx = HALF
    if (style === 'sway') mx = HALF + Math.sin(phase * Math.PI * 5.5) * 68
    else if (style === 'rotate') mx = HALF + Math.sin(phase * 1.15) * 110

    ctx.strokeStyle = 'rgba(61, 107, 102, 0.72)'
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.moveTo(150, yCurr)
    ctx.lineTo(SIZE - 150, yCurr)
    ctx.stroke()

    ctx.fillStyle = 'rgba(179, 57, 43, 0.85)'
    ctx.beginPath()
    ctx.arc(mx, yCurr, 10, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#fcfaf2'
    ctx.lineWidth = 3
    ctx.stroke()
  }
  ctx.restore()
}
