import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

import {
  BAKE_BATCH,
  BAKE_THRESHOLD,
  PIGMENTS,
  SHAPE_IDS,
  SIZE,
  STYLE_IDS,
  canvasToNorm,
  type DipStyle,
  type FanShape,
  type MarblingOp,
  type Pigment,
  type PresetId,
  type SealText
} from '../src/model.ts'
import { FAN_BOUNDS } from '../src/geometry.ts'
import {
  buildPresetOps,
  createDipOp,
  createDropOp,
  createTineOp,
  createVortexOp
} from '../src/marbling.ts'
import { createMarblingGL } from '../src/gl.ts'
import { createPaperGrainCanvas, renderFanToContext } from '../src/fan.ts'
import { buildFan, disposeGroup } from './fanMesh.ts'

type Tool3D = 'drop' | 'stir' | 'swirl'

type DipPhase =
  | { kind: 'idle' }
  | {
      kind: 'approach'
      elapsed: number
      duration: number
      startPos: THREE.Vector3
      startQuat: THREE.Quaternion
      targetPos: THREE.Vector3
      targetQuat: THREE.Quaternion
    }
  | {
      kind: 'immerse'
      progress: number
      sourceCount: number
      shapeId: number
      styleId: number
      depthRatio: number
      dipOp: MarblingOp
    }
  | {
      kind: 'lift'
      elapsed: number
      duration: number
      startPos: THREE.Vector3
      startQuat: THREE.Quaternion
      targetPos: THREE.Vector3
      targetQuat: THREE.Quaternion
    }

const TABLE_Y = -0.25
const WATER_Y = 0
const WATER_MAX_R = 0.985
const DIP_TILT = 0.35
const DISPLAY_POS = new THREE.Vector3(1.75, 0.95, 0.1)
const DISPLAY_QUAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.45, 0, 'XYZ'))
const BASE_FACEDOWN_QUAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, Math.PI, 'XYZ'))
const DIP_QUAT = new THREE.Quaternion()
  .setFromAxisAngle(new THREE.Vector3(1, 0, 0), -DIP_TILT)
  .multiply(BASE_FACEDOWN_QUAT)

function requireEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id)
  if (!el) throw new Error(`Missing required element #${id}`)
  return el as T
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function createCanvas2D(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = SIZE
  c.height = SIZE
  const ctx = c.getContext('2d')!
  return [c, ctx]
}

function main(): void {
  const sceneCanvas = requireEl<HTMLCanvasElement>('scene')
  const fallbackMsg = requireEl<HTMLElement>('fallbackMsg')
  const statusLine = requireEl<HTMLElement>('statusLine')
  const paletteEl = requireEl<HTMLElement>('palette')
  const activePigmentEl = requireEl<HTMLElement>('activePigment')
  const dropSizeInput = requireEl<HTMLInputElement>('dropSize')
  const dropSizeValue = requireEl<HTMLOutputElement>('dropSizeValue')
  const dipDepthInput = requireEl<HTMLInputElement>('dipDepth')
  const dipDepthValue = requireEl<HTMLOutputElement>('dipDepthValue')
  const btnDip = requireEl<HTMLButtonElement>('btnDip')
  const btnClearWater = requireEl<HTMLButtonElement>('btnClearWater')
  const btnClearFan = requireEl<HTMLButtonElement>('btnClearFan')
  const btnImport = requireEl<HTMLButtonElement>('btnImport')
  const btnExport = requireEl<HTMLButtonElement>('btnExport')
  const importFile = requireEl<HTMLInputElement>('importFile')

  function setStatus(msg: string): void {
    statusLine.textContent = msg
  }

  // Offscreen canvases for the reused marbling engine
  const [waterCanvas, waterCtx] = createCanvas2D()
  const [fanLayerCanvas, fanLayerCtx] = createCanvas2D()
  const [preDipFanCanvas, preDipCtx] = createCanvas2D()
  const [faceCanvas, faceCtx] = createCanvas2D()
  const paperGrainCanvas = createPaperGrainCanvas()

  const glResult = createMarblingGL(waterCtx, fanLayerCtx)
  if (!glResult.available) {
    fallbackMsg.hidden = false
    setStatus('WebGL2 required')
    return
  }
  const glEngine = glResult

  // Renderer
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas: sceneCanvas, antialias: true })
  } catch {
    fallbackMsg.hidden = false
    setStatus('WebGL2 required')
    return
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(window.innerWidth, window.innerHeight, false)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  // Scene & Environment
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x181310)
  scene.fog = new THREE.Fog(0x181310, 7, 16)

  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = envTex
  pmrem.dispose()

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 40)
  camera.position.set(0, 2.6, 3.4)

  // Lights
  const keyLight = new THREE.DirectionalLight(0xffe9c8, 2.2)
  keyLight.position.set(2.8, 5.2, 3.0)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(2048, 2048)
  keyLight.shadow.camera.near = 1
  keyLight.shadow.camera.far = 14
  keyLight.shadow.camera.left = -4
  keyLight.shadow.camera.right = 4
  keyLight.shadow.camera.top = 3.5
  keyLight.shadow.camera.bottom = -3.5
  keyLight.shadow.bias = -0.0006
  scene.add(keyLight)

  const rimLight = new THREE.DirectionalLight(0x9fbcd8, 0.65)
  rimLight.position.set(-3.5, 2.6, -2.8)
  scene.add(rimLight)

  // Textures
  const maxAniso = renderer.capabilities.getMaxAnisotropy()
  const waterTex = new THREE.CanvasTexture(waterCanvas)
  waterTex.colorSpace = THREE.SRGBColorSpace
  waterTex.anisotropy = maxAniso

  const faceTex = new THREE.CanvasTexture(faceCanvas)
  faceTex.colorSpace = THREE.SRGBColorSpace
  faceTex.anisotropy = maxAniso

  const faceTexGltf = new THREE.CanvasTexture(faceCanvas)
  faceTexGltf.colorSpace = THREE.SRGBColorSpace
  faceTexGltf.anisotropy = maxAniso
  faceTexGltf.flipY = false

  function markFaceDirty(): void {
    faceTex.needsUpdate = true
    faceTexGltf.needsUpdate = true
  }

  // Table
  const tableGeo = new THREE.PlaneGeometry(18, 18)
  tableGeo.rotateX(-Math.PI / 2)
  const tableMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a20,
    roughness: 0.8,
    metalness: 0.04
  })
  const table = new THREE.Mesh(tableGeo, tableMat)
  table.position.y = TABLE_Y
  table.receiveShadow = true
  scene.add(table)

  // Basin (dark lacquer bowl via LatheGeometry)
  const basinProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.2),
    new THREE.Vector2(0.86, -0.2),
    new THREE.Vector2(0.96, -0.14),
    new THREE.Vector2(1.01, -0.02),
    new THREE.Vector2(1.01, 0.08),
    new THREE.Vector2(1.04, 0.12),
    new THREE.Vector2(1.13, 0.12),
    new THREE.Vector2(1.16, 0.07),
    new THREE.Vector2(1.14, -0.08),
    new THREE.Vector2(1.02, -0.21),
    new THREE.Vector2(0.88, -0.25),
    new THREE.Vector2(0.0, -0.25)
  ]
  const basinGeo = new THREE.LatheGeometry(basinProfile, 96)
  const basinMat = new THREE.MeshPhysicalMaterial({
    color: 0x2a1712,
    roughness: 0.24,
    metalness: 0.06,
    clearcoat: 0.8,
    clearcoatRoughness: 0.18
  })
  const basin = new THREE.Mesh(basinGeo, basinMat)
  basin.castShadow = true
  basin.receiveShadow = true
  scene.add(basin)

  // Water surface: canvas top (ny=-1) maps to world z=-1 (far side)
  const waterGeo = new THREE.CircleGeometry(1, 128)
  waterGeo.rotateX(-Math.PI / 2)
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    roughness: 0.25,
    metalness: 0
  })
  const waterMesh = new THREE.Mesh(waterGeo, waterMat)
  waterMesh.position.y = WATER_Y
  waterMesh.receiveShadow = true
  scene.add(waterMesh)

  // Fan material & procedural mesh
  const faceMat = new THREE.MeshPhysicalMaterial({
    map: faceTex,
    roughness: 0.5,
    clearcoat: 0.6,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide
  })

  // State
  let ops: MarblingOp[] = []
  let hasBaseTex = false
  let currentTool: Tool3D = 'drop'
  let currentPigment: Pigment = PIGMENTS[0]
  let dropRadiusPx = 42
  let fanShape: FanShape = 'round'
  let dipStyle: DipStyle = 'straight'
  let dipDepth = 100
  const seal: SealText = '漆韵'
  let dropSeed = 1
  let dipCount = 0
  let dipPhase: DipPhase = { kind: 'idle' }
  let isPainting = false
  let lastNorm: [number, number] | null = null
  let activePointerId: number | null = null
  let importedRoot: THREE.Object3D | null = null

  let fanGroup: THREE.Group = buildFan(fanShape, faceMat)
  fanGroup.position.copy(DISPLAY_POS)
  fanGroup.quaternion.copy(DISPLAY_QUAT)
  scene.add(fanGroup)

  function isDipping(): boolean {
    return dipPhase.kind !== 'idle'
  }

  function recompositeFan(): void {
    renderFanToContext(
      faceCtx,
      fanLayerCanvas,
      paperGrainCanvas,
      { fanShape, dipStyle, dipDepth, seal },
      { scanProgress: null, includeSeal: true }
    )
    markFaceDirty()
  }

  function rebuildFan(shape: FanShape): void {
    const oldPos = fanGroup.position.clone()
    const oldQuat = fanGroup.quaternion.clone()
    scene.remove(fanGroup)
    disposeGroup(fanGroup, faceMat)
    fanShape = shape
    fanGroup = buildFan(fanShape, faceMat)
    fanGroup.position.copy(oldPos)
    fanGroup.quaternion.copy(oldQuat)
    scene.add(fanGroup)
    recompositeFan()
  }

  function maybeBakeOverflow(): void {
    if (ops.length <= BAKE_THRESHOLD) return
    const batch = ops.slice(0, BAKE_BATCH)
    glEngine.bakeOldest(batch, hasBaseTex)
    ops = ops.slice(BAKE_BATCH)
    hasBaseTex = true
  }

  function renderWater(samples = 4): void {
    glEngine.renderWater(ops, ops.length, hasBaseTex, samples)
    waterTex.needsUpdate = true
  }

  function applyPreset(name: PresetId): void {
    if (isDipping()) return
    ops = buildPresetOps(name)
    hasBaseTex = false
    renderWater(4)
    setStatus(`已载入预设 Preset: ${name}`)
  }

  function getDipPosition(shapeId: number, progress: number, depthRatio: number): THREE.Vector3 {
    const b = FAN_BOUNDS[shapeId]
    const zc = b.yMin + (b.yMax - b.yMin) * progress * depthRatio
    return new THREE.Vector3(0, WATER_Y - Math.tan(DIP_TILT) * zc + 0.004, 0)
  }

  // Raycasting helper
  const raycaster = new THREE.Raycaster()
  const pointerNdc = new THREE.Vector2()

  function raycastWater(e: PointerEvent): [number, number] | null {
    const rect = sceneCanvas.getBoundingClientRect()
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointerNdc, camera)
    const hits = raycaster.intersectObject(waterMesh, false)
    if (hits.length === 0 || !hits[0].uv) return null
    const uv = hits[0].uv
    const cx = uv.x * SIZE
    const cy = (1 - uv.y) * SIZE
    const [nx, ny] = canvasToNorm(cx, cy)
    if (Math.hypot(nx, ny) > WATER_MAX_R) return null
    return [nx, ny]
  }

  // Register canvas pointerdown BEFORE creating OrbitControls
  let controls: OrbitControls | null = null

  function finishStroke(): void {
    if (!isPainting) return
    isPainting = false
    lastNorm = null
    if (activePointerId !== null) {
      sceneCanvas.releasePointerCapture?.(activePointerId)
      activePointerId = null
    }
    if (controls) controls.enabled = true
    if (!isDipping()) {
      renderWater(4)
    }
  }

  sceneCanvas.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0 || isDipping()) return
    const hit = raycastWater(e)
    if (!hit) return

    e.stopPropagation()
    if (controls) controls.enabled = false
    activePointerId = e.pointerId
    sceneCanvas.setPointerCapture?.(e.pointerId)
    isPainting = true
    lastNorm = hit

    const [nx, ny] = hit
    if (currentTool === 'drop') {
      const rNorm = dropRadiusPx / 256
      ops.push(createDropOp(nx, ny, rNorm, currentPigment, dropSeed++ * 1.618))
      maybeBakeOverflow()
      renderWater(4)
      setStatus(`滴入 ${currentPigment.name} ${currentPigment.enName} (${dropRadiusPx}px)`)
    } else if (currentTool === 'swirl') {
      ops.push(createVortexOp(nx, ny, 1.35))
      maybeBakeOverflow()
      renderWater(2)
      setStatus('旋涡扰动 Swirl vortex applied')
    }
  })

  sceneCanvas.addEventListener('pointermove', (e: PointerEvent) => {
    if (!isPainting || !lastNorm || isDipping()) return
    const hit = raycastWater(e)
    if (!hit) return

    const [ax, ay] = lastNorm
    const [bx, by] = hit
    const dx = bx - ax
    const dy = by - ay
    const dist = Math.hypot(dx, dy)

    if (currentTool === 'stir' && dist >= 0.026) {
      ops.push(createTineOp(ax, ay, bx, by))
      maybeBakeOverflow()
      renderWater(1)
      lastNorm = hit
    } else if (currentTool === 'swirl' && dist >= 0.035) {
      const sign = dx * by - dy * bx >= 0 ? -1 : 1
      ops.push(createVortexOp(bx, by, sign * Math.min(1.15, dist * 8.5)))
      maybeBakeOverflow()
      renderWater(1)
      lastNorm = hit
    }
  })

  sceneCanvas.addEventListener('pointerup', finishStroke)
  sceneCanvas.addEventListener('pointercancel', finishStroke)

  // Construct OrbitControls AFTER the canvas pointerdown listener
  controls = new OrbitControls(camera, sceneCanvas)
  controls.target.set(0.4, 0.1, 0)
  controls.enableDamping = true
  controls.dampingFactor = 0.07
  controls.minDistance = 2
  controls.maxDistance = 8
  controls.maxPolarAngle = Math.PI * 0.49
  controls.update()

  // Controls UI wiring
  function setPressed(selector: string, match: (el: HTMLElement) => boolean): void {
    document.querySelectorAll<HTMLElement>(selector).forEach(el => {
      el.setAttribute('aria-pressed', match(el) ? 'true' : 'false')
    })
  }

  function setControlsDisabled(disabled: boolean): void {
    btnDip.disabled = disabled
    btnClearWater.disabled = disabled
    btnClearFan.disabled = disabled
    document.querySelectorAll<HTMLButtonElement>('[data-shape], [data-dip], [data-preset]').forEach(b => {
      b.disabled = disabled
    })
  }

  // Palette swatches
  PIGMENTS.forEach((p, idx) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = p.metallic ? 'swatch metallic' : 'swatch'
    btn.style.backgroundColor = p.hex
    btn.title = `${p.name} ${p.enName}`
    btn.setAttribute('aria-label', `${p.name} ${p.enName}`)
    btn.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false')
    btn.addEventListener('click', () => {
      currentPigment = p
      activePigmentEl.textContent = `${p.name} ${p.enName}`
      setPressed('.swatch', el => el === btn)
      currentTool = 'drop'
      const radio = document.querySelector<HTMLInputElement>('input[name="tool"][value="drop"]')
      if (radio) radio.checked = true
    })
    paletteEl.appendChild(btn)
  })

  // Tool radios
  document.querySelectorAll<HTMLInputElement>('input[name="tool"]').forEach(input => {
    input.addEventListener('change', () => {
      if (input.checked) currentTool = input.value as Tool3D
    })
  })

  // Presets
  document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (isDipping()) return
      setPressed('[data-preset]', el => el === btn)
      applyPreset(btn.dataset.preset as PresetId)
    })
  })

  // Shapes
  document.querySelectorAll<HTMLButtonElement>('[data-shape]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (isDipping()) return
      const shape = btn.dataset.shape as FanShape
      setPressed('[data-shape]', el => el === btn)
      rebuildFan(shape)
      setStatus(`已切换扇形 Shape: ${shape}`)
    })
  })

  // Dip styles
  document.querySelectorAll<HTMLButtonElement>('[data-dip]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (isDipping()) return
      dipStyle = btn.dataset.dip as DipStyle
      setPressed('[data-dip]', el => el === btn)
      setStatus(`入水手法 Dip style: ${dipStyle}`)
    })
  })

  // Sliders
  dropSizeInput.addEventListener('input', () => {
    dropRadiusPx = Number(dropSizeInput.value)
    dropSizeValue.textContent = `${dropRadiusPx} px`
  })
  dipDepthInput.addEventListener('input', () => {
    dipDepth = Number(dipDepthInput.value)
    dipDepthValue.textContent = `${dipDepth}%`
  })

  // Dip button
  btnDip.addEventListener('click', () => {
    if (isDipping()) return
    if (ops.length === 0 && !hasBaseTex) {
      setStatus('水面为空 · Water basin is empty')
      return
    }
    finishStroke()
    setControlsDisabled(true)
    const shapeId = SHAPE_IDS[fanShape]
    const targetPos = getDipPosition(shapeId, 0, dipDepth / 100)
    dipPhase = {
      kind: 'approach',
      elapsed: 0,
      duration: 0.7,
      startPos: fanGroup.position.clone(),
      startQuat: fanGroup.quaternion.clone(),
      targetPos,
      targetQuat: DIP_QUAT.clone()
    }
    setStatus('准备入水 Approaching water...')
  })

  // Clear buttons
  btnClearWater.addEventListener('click', () => {
    if (isDipping()) return
    ops = []
    hasBaseTex = false
    setPressed('[data-preset]', () => false)
    renderWater(4)
    setStatus('已清空水面 Water cleared')
  })

  btnClearFan.addEventListener('click', () => {
    if (isDipping()) return
    fanLayerCtx.clearRect(0, 0, SIZE, SIZE)
    preDipCtx.clearRect(0, 0, SIZE, SIZE)
    dipCount = 0
    recompositeFan()
    setStatus('已清空扇面 Fan cleared')
  })

  // Import .glb / .gltf
  const gltfLoader = new GLTFLoader()
  btnImport.addEventListener('click', () => {
    importFile.value = ''
    importFile.click()
  })

  importFile.addEventListener('change', async () => {
    const file = importFile.files?.[0]
    if (!file) return
    setStatus(`正在解析 Importing ${file.name}...`)
    try {
      const buf = await file.arrayBuffer()
      gltfLoader.parse(
        buf,
        '',
        gltf => {
          if (importedRoot) {
            scene.remove(importedRoot)
            disposeGroup(importedRoot)
            importedRoot = null
          }

          const root = gltf.scene
          // Normalize scale so largest dimension is 1.2
          const box = new THREE.Box3().setFromObject(root)
          const size = new THREE.Vector3()
          box.getSize(size)
          const maxDim = Math.max(size.x, size.y, size.z, 1e-4)
          const scale = 1.2 / maxDim
          root.scale.setScalar(scale)

          root.updateMatrixWorld(true)
          const scaledBox = new THREE.Box3().setFromObject(root)
          const center = new THREE.Vector3()
          scaledBox.getCenter(center)
          root.position.set(-1.9 - center.x, TABLE_Y - scaledBox.min.y, 0.2 - center.z)

          let meshCount = 0
          let texturedCount = 0
          const pattern = /face|fan|canvas|paper/i

          root.traverse(obj => {
            if (!(obj instanceof THREE.Mesh)) return
            meshCount += 1
            obj.castShadow = true
            obj.receiveShadow = true

            const matName = Array.isArray(obj.material)
              ? obj.material.map(m => m.name).join(' ')
              : obj.material?.name ?? ''
            const hasUv = Boolean(obj.geometry?.getAttribute('uv'))
            if (hasUv && (pattern.test(obj.name) || pattern.test(matName))) {
              obj.material = new THREE.MeshPhysicalMaterial({
                map: faceTexGltf,
                roughness: 0.5,
                clearcoat: 0.6,
                clearcoatRoughness: 0.35,
                side: THREE.DoubleSide
              })
              texturedCount += 1
            }
          })

          scene.add(root)
          importedRoot = root
          setStatus(`Loaded ${meshCount} meshes, ${texturedCount} received lacquer texture`)
        },
        err => {
          console.error('GLTF parse error:', err)
          setStatus('模型解析失败 Failed to parse .glb/.gltf')
        }
      )
    } catch (err) {
      console.error('GLTF load error:', err)
      setStatus('读取文件失败 Failed to read file')
    }
  })

  // Export .glb
  const gltfExporter = new GLTFExporter()
  btnExport.addEventListener('click', async () => {
    try {
      setStatus('正在导出 Exporting lacquer-fan-3d.glb...')
      const result = await gltfExporter.parseAsync(fanGroup, { binary: true })
      const buffer = result instanceof ArrayBuffer
        ? result
        : new TextEncoder().encode(JSON.stringify(result))
      const blob = new Blob([buffer], { type: 'model/gltf-binary' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'lacquer-fan-3d.glb'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setStatus('已导出 lacquer-fan-3d.glb')
    } catch (err) {
      console.error('GLTF export error:', err)
      setStatus('导出失败 Export failed')
    }
  })

  // Resize handling
  window.addEventListener('resize', () => {
    const w = window.innerWidth
    const h = window.innerHeight
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
  })

  // Initialize basin & fan
  recompositeFan()
  applyPreset('landscape')

  // Animation loop
  let lastTime = performance.now()
  let clockTime = 0

  function animate(now: number): void {
    requestAnimationFrame(animate)
    const dt = Math.min(0.05, (now - lastTime) / 1000)
    lastTime = now
    clockTime += dt

    if (dipPhase.kind === 'idle') {
      fanGroup.position.set(
        DISPLAY_POS.x,
        DISPLAY_POS.y + Math.sin(clockTime * 1.4) * 0.02,
        DISPLAY_POS.z
      )
      fanGroup.quaternion.copy(DISPLAY_QUAT)
    } else if (dipPhase.kind === 'approach') {
      dipPhase.elapsed += dt
      const t = Math.min(1, dipPhase.elapsed / dipPhase.duration)
      const k = easeInOutCubic(t)
      fanGroup.position.lerpVectors(dipPhase.startPos, dipPhase.targetPos, k)
      fanGroup.quaternion.slerpQuaternions(dipPhase.startQuat, dipPhase.targetQuat, k)

      if (t >= 1) {
        const shapeId = SHAPE_IDS[fanShape]
        const styleId = STYLE_IDS[dipStyle]
        const depthRatio = dipDepth / 100
        const sourceCount = ops.length

        preDipCtx.clearRect(0, 0, SIZE, SIZE)
        preDipCtx.drawImage(fanLayerCanvas, 0, 0)
        glEngine.uploadPrevFan(preDipFanCanvas)
        glEngine.uploadOps(ops, sourceCount)

        const dipOp = createDipOp(shapeId, styleId, depthRatio, 0)
        ops.push(dipOp)

        dipPhase = {
          kind: 'immerse',
          progress: 0,
          sourceCount,
          shapeId,
          styleId,
          depthRatio,
          dipOp
        }
        setStatus('浸染中 Immersing fan...')
      }
    } else if (dipPhase.kind === 'immerse') {
      dipPhase.progress = Math.min(1, dipPhase.progress + 0.018)
      const p = dipPhase.progress
      const isFinal = p >= 1
      const samples = isFinal ? 4 : 1

      dipPhase.dipOp.r1[0] = p
      glEngine.renderDipFan(
        dipPhase.sourceCount,
        hasBaseTex,
        dipPhase.shapeId,
        dipPhase.styleId,
        dipPhase.depthRatio,
        p,
        samples
      )
      glEngine.renderWater(ops, ops.length, hasBaseTex, samples)
      waterTex.needsUpdate = true
      recompositeFan()

      fanGroup.position.copy(getDipPosition(dipPhase.shapeId, p, dipPhase.depthRatio))
      fanGroup.quaternion.copy(DIP_QUAT)

      if (isFinal) {
        dipPhase = {
          kind: 'lift',
          elapsed: 0,
          duration: 0.9,
          startPos: fanGroup.position.clone(),
          startQuat: fanGroup.quaternion.clone(),
          targetPos: DISPLAY_POS.clone(),
          targetQuat: DISPLAY_QUAT.clone()
        }
        setStatus('出水 Lifting fan...')
      }
    } else if (dipPhase.kind === 'lift') {
      dipPhase.elapsed += dt
      const t = Math.min(1, dipPhase.elapsed / dipPhase.duration)
      const k = easeInOutCubic(t)
      fanGroup.position.lerpVectors(dipPhase.startPos, dipPhase.targetPos, k)
      fanGroup.quaternion.slerpQuaternions(dipPhase.startQuat, dipPhase.targetQuat, k)

      if (t >= 1) {
        dipPhase = { kind: 'idle' }
        dipCount += 1
        maybeBakeOverflow()
        setControlsDisabled(false)
        setStatus(`浸染完成 Dip ${dipCount} complete`)
      }
    }

    controls?.update()
    renderer.render(scene, camera)
  }

  requestAnimationFrame(animate)
}

main()
