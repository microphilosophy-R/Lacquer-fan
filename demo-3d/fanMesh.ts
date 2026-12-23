import * as THREE from 'three'
import { BEGONIA_CONTOUR } from '../src/geometry.ts'
import type { FanShape } from '../src/model.ts'

const FOLD_PIVOT_Y = -0.7421875
const FOLD_OUTER_R = 1.4140625
const FOLD_INNER_R = 0.515625
const FOLD_HALF_ANGLE = 1.19
const ROUND_CENTER_Y = 0.125
const ROUND_RADIUS = 0.6953125
const FACE_THICKNESS = 0.012

function buildFaceShape(shape: FanShape): { faceShape: THREE.Shape; rimPoints: THREE.Vector3[] } {
  const faceShape = new THREE.Shape()
  const rimPoints: THREE.Vector3[] = []

  if (shape === 'round') {
    faceShape.absarc(0, ROUND_CENTER_Y, ROUND_RADIUS, 0, Math.PI * 2, false)
    const samples = 160
    for (let i = 0; i < samples; i++) {
      const a = (i / samples) * Math.PI * 2
      rimPoints.push(
        new THREE.Vector3(Math.cos(a) * ROUND_RADIUS, ROUND_CENTER_Y + Math.sin(a) * ROUND_RADIUS, 0)
      )
    }
  } else if (shape === 'begonia') {
    for (let i = 0; i < BEGONIA_CONTOUR.length; i++) {
      const [nx, ny] = BEGONIA_CONTOUR[i]
      const x = nx
      const y = -ny
      if (i === 0) faceShape.moveTo(x, y)
      else faceShape.lineTo(x, y)
    }
    faceShape.closePath()
    const total = BEGONIA_CONTOUR.length
    const samples = 160
    for (let i = 0; i < samples; i++) {
      const idx = Math.floor((i / samples) * total) % total
      const [nx, ny] = BEGONIA_CONTOUR[idx]
      rimPoints.push(new THREE.Vector3(nx, -ny, 0))
    }
  } else {
    const startAngle = Math.PI / 2 - FOLD_HALF_ANGLE
    const endAngle = Math.PI / 2 + FOLD_HALF_ANGLE
    faceShape.absarc(0, FOLD_PIVOT_Y, FOLD_OUTER_R, startAngle, endAngle, false)
    faceShape.absarc(0, FOLD_PIVOT_Y, FOLD_INNER_R, endAngle, startAngle, true)
    faceShape.closePath()
  }

  return { faceShape, rimPoints }
}

function addHandleAndTassel(group: THREE.Group, topY: number): void {
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5d4028,
    roughness: 0.55,
    metalness: 0.05
  })
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xc9a659,
    roughness: 0.3,
    metalness: 0.78
  })
  const tasselMat = new THREE.MeshStandardMaterial({
    color: 0xa8362e,
    roughness: 0.72,
    metalness: 0.02
  })

  const handleLen = 0.42
  const handleGeo = new THREE.CylinderGeometry(0.022, 0.026, handleLen, 20)
  const handle = new THREE.Mesh(handleGeo, woodMat)
  handle.position.set(0, topY - handleLen / 2, 0)
  handle.castShadow = true
  group.add(handle)

  const collarGeo = new THREE.CylinderGeometry(0.0285, 0.0285, 0.036, 20)
  const collar = new THREE.Mesh(collarGeo, goldMat)
  collar.position.set(0, topY - 0.028, 0)
  collar.castShadow = true
  group.add(collar)

  const bottomY = topY - handleLen
  const beadGeo = new THREE.SphereGeometry(0.022, 16, 12)
  const bead = new THREE.Mesh(beadGeo, tasselMat)
  bead.position.set(0, bottomY - 0.032, 0)
  bead.castShadow = true
  group.add(bead)

  const ringGeo = new THREE.TorusGeometry(0.018, 0.005, 8, 20)
  const ring = new THREE.Mesh(ringGeo, tasselMat)
  ring.position.set(0, bottomY - 0.012, 0)
  ring.castShadow = true
  group.add(ring)

  const coneGeo = new THREE.ConeGeometry(0.03, 0.11, 18)
  const cone = new THREE.Mesh(coneGeo, tasselMat)
  cone.position.set(0, bottomY - 0.095, 0)
  cone.castShadow = true
  group.add(cone)
}

function addFoldRibs(group: THREE.Group): void {
  const ribCount = 17
  const ribMat = new THREE.MeshStandardMaterial({
    color: 0x8b6540,
    roughness: 0.58,
    metalness: 0.04
  })
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0x523620,
    roughness: 0.48,
    metalness: 0.08
  })
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd3b060,
    roughness: 0.28,
    metalness: 0.85
  })

  const ribLen = 1.42
  for (let i = 0; i < ribCount; i++) {
    const t = i / (ribCount - 1)
    const angleFromY = -FOLD_HALF_ANGLE + t * FOLD_HALF_ANGLE * 2
    const isGuard = i === 0 || i === ribCount - 1

    const width = isGuard ? 0.032 : 0.014
    const depth = isGuard ? 0.022 : 0.008
    const geo = new THREE.BoxGeometry(width, ribLen, depth)
    geo.translate(0, ribLen / 2, 0)

    const mesh = new THREE.Mesh(geo, isGuard ? guardMat : ribMat)
    mesh.position.set(0, FOLD_PIVOT_Y, isGuard ? 0 : -0.011)
    mesh.rotation.z = -angleFromY
    mesh.castShadow = true
    group.add(mesh)
  }

  const rivetGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.038, 24)
  rivetGeo.rotateX(Math.PI / 2)
  const rivet = new THREE.Mesh(rivetGeo, guardMat)
  rivet.position.set(0, FOLD_PIVOT_Y, 0)
  rivet.castShadow = true
  group.add(rivet)

  const pinGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.046, 20)
  pinGeo.rotateX(Math.PI / 2)
  const pin = new THREE.Mesh(pinGeo, brassMat)
  pin.position.set(0, FOLD_PIVOT_Y, 0)
  pin.castShadow = true
  group.add(pin)
}

export function buildFan(shape: FanShape, faceMat: THREE.Material): THREE.Group {
  const group = new THREE.Group()
  group.name = `LacquerFan_${shape}`

  const { faceShape, rimPoints } = buildFaceShape(shape)
  const extrudeGeo = new THREE.ExtrudeGeometry(faceShape, {
    depth: FACE_THICKNESS,
    bevelEnabled: false,
    curveSegments: 96
  })
  extrudeGeo.translate(0, 0, -FACE_THICKNESS / 2)

  // Overwrite UVs across the whole mesh to match normalized canvas coordinates (flipY = true).
  const posAttr = extrudeGeo.getAttribute('position')
  const uvAttr = extrudeGeo.getAttribute('uv')
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i)
    const y = posAttr.getY(i)
    uvAttr.setXY(i, (x + 1) / 2, (y + 1) / 2)
  }
  uvAttr.needsUpdate = true

  const edgeMat = new THREE.MeshStandardMaterial({
    color: shape === 'fold' ? 0xc8beaa : 0x5a3f28,
    roughness: 0.65,
    metalness: 0.02
  })

  const faceMesh = new THREE.Mesh(extrudeGeo, [faceMat, edgeMat])
  faceMesh.name = 'FanFace'
  faceMesh.castShadow = true
  faceMesh.receiveShadow = true
  group.add(faceMesh)

  if (shape === 'round' || shape === 'begonia') {
    const curve = new THREE.CatmullRomCurve3(rimPoints, true)
    const rimGeo = new THREE.TubeGeometry(curve, 160, 0.012, 10, true)
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x6f4e32,
      roughness: 0.5,
      metalness: 0.06
    })
    const rim = new THREE.Mesh(rimGeo, rimMat)
    rim.name = 'FanRim'
    rim.castShadow = true
    group.add(rim)

    const topY = shape === 'round' ? -0.547 : -0.5
    addHandleAndTassel(group, topY)
  } else {
    addFoldRibs(group)
  }

  return group
}

export function disposeGroup(group: THREE.Object3D, keepMaterial?: THREE.Material): void {
  const seenGeos = new Set<THREE.BufferGeometry>()
  const seenMats = new Set<THREE.Material>()

  group.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return
    if (obj.geometry && !seenGeos.has(obj.geometry)) {
      seenGeos.add(obj.geometry)
      obj.geometry.dispose()
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const mat of mats) {
      if (mat && mat !== keepMaterial && !seenMats.has(mat)) {
        seenMats.add(mat)
        mat.dispose()
      }
    }
  })
}
