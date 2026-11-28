// Byggeklodser's 3D scene (Krea PRD-03 §4.1) — three.js, imperative, OUTSIDE React. The pure world
// (`blockWorld.ts`) is the truth; this is only its picture, so a lost GPU context rebuilds from it.
//
// The rules this file exists to keep:
//   - ONE WebGLRenderer per game mount (several contexts on iOS is the memory-crash path).
//   - RENDER ON DEMAND. Nothing here runs a continuous requestAnimationFrame loop: a state change, a
//     camera move or a resize asks for ONE frame (`requestRender`), and an animation runs frames only
//     until it ends. The app at rest costs ~0 (`animation-and-performance.md`), measured by the frame
//     counter this class publishes on the canvas (`data-blocks-frames`).
//   - DPR capped (`DPR_CAP`), the one tuning constant for heat on the A10X.
//   - dispose() releases everything, and the canvas goes 0×0 — the renderer is created in an effect,
//     never in render (StrictMode's dev double-mount, the trap Farvelæg hit).
//
// The look (owner, 2026-11-06): the plate rests on a calm STUDIO floor that fades into the wall — no
// floating island, no painted landscape, ONE plain plate (2026-11-07, J8PYR: no themes). Doors (1×2) and
// windows are thin panels, set into a wall or standing on their own; there are no wheels and no roofs.
//
// Imports name `three` core classes one by one — never `import * as THREE`, never the addons barrel —
// and the whole module is reached only through the lazy `/krea/klodser` route (`blocks.test.ts`).

import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  HemisphereLight,
  DirectionalLight,
  AmbientLight,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  MeshBasicMaterial,
  BoxGeometry,
  PlaneGeometry,
  SphereGeometry,
  Float32BufferAttribute,
  BackSide,
  DoubleSide,
  Plane,
  BufferGeometry,
  CanvasTexture,
  Matrix4,
  Color,
  Raycaster,
  Vector2,
  Vector3,
  NearestFilter,
  LinearMipmapLinearFilter,
  LinearFilter,
  RepeatWrapping,
  PCFSoftShadowMap,
  SRGBColorSpace,
  DynamicDrawUsage,
  type Material,
  type Texture,
  type Object3D,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { DOOR_H, DOOR_W, MATERIAL_KINDS, MAX_BLOCKS, isMaterial, type Block, type BlockKind, type Cell, type MaterialKind, type Target } from '../blockWorld.ts'
import { BLOCK_CLOUDS, BLOCK_EDGE, BLOCK_HILLS, BLOCK_SUN, BLOCK_OUTSIDE_GRID, BLOCK_PLATE, BLOCK_SKY, BLOCK_TREES } from '../../../../config/kreaBlocks.ts'
import { facingAngle } from './geometry.ts'
import { clayNormalMap, loadTexture, materialTexture } from './textures.ts'
import { CAMERA, cameraPosition, clampTarget, fitBox, lerpPose, type Pose } from '../cameraRig.ts'
import { CRAYON_HEX } from '../../canvas/brushes.ts'

/**
 * Device-pixel cap (§4.1). 1.5, not the iPad's own 2 (perf pass 2026-11-28): at 2 the 12.9" iPad drew
 * 2732×2048 = 5.6 Mpx a frame and the A10X lagged. 1.5 is 44% fewer pixels, and a soft clay scene shows
 * no detail that needs the extra resolution. Measured (rung 1, software GL, relative): −35% per frame.
 */
export const DPR_CAP = 1.5
/**
 * Max anisotropic filtering on the ground tiles. The device maximum (16) was ~15–25% of a frame at the
 * low camera tilt, where nearly the whole ground is seen at a grazing angle; 4 keeps the grid crisp in
 * the build area and only softens the far distance slightly.
 */
const ANISO_CAP = 4
/** Edge rounding as a share of a cell (§4.7: ≈ 0.08). */
const RADIUS = 0.08
/** The plate's clay slab, resting on the studio floor. */
const SLAB_DEPTH = 0.6
/** The camera always looks here: the plate's centre, a little above its top (§2.3: no panning). */
const TARGET = { x: 0, y: 0.5, z: 0 }
/** Horizon mode: the box (cells either side of the look-at point) that fills the view at zoom 1. */
const VIEW_HALF = 8
/** Horizon mode: the ground plane's side — a multiple of 4, so its checker lines up with the cells. */
const GROUND = 3744
/** Horizon mode: half the shadow's square, around the look-at point (the shadow travels with the view). */
const SHADOW_REACH = 26
const SKY_RADIUS = 1500
/** How far the view may travel before the shadow is redrawn round it (well inside SHADOW_REACH). */
const SHADOW_STEP = 8
/**
 * The key light's distance from what it lights: above the tallest tower (heightCap 48, owner GJD3V) —
 * a light lower than a tower leaves the top of it out of the shadow pass.
 */
const SUN_LIGHT_DIST = 90
/** A block picked up to move (T59B2) floats this far above its cell, held AND dragged alike. */
const LIFT = 0.3
/** The pick-up rise, so the hold visibly turns into "you're holding it now". */
const LIFT_MS = 140
/** Window and door panels: thin slabs, framed in these colours on their edges. */
const PANEL_DEPTH = 0.16
/** Panels hang at the BACK of their cell, against whatever they were tapped onto (owner QHYV8: nothing
 * replaces a block any more, so a window tapped onto a wall must sit ON the wall, not a cell in front). */
const PANEL_OUT = -(0.5 - PANEL_DEPTH / 2 - 0.01)
const WINDOW_FRAME = '#F2EEE6'
const DOOR_FRAME = '#6B4423'
/** How strongly the seeded clay grain bends the light. Subtle (owner: "subtle clay"). */
const CLAY_GRAIN = 0.18

export type FaceArt = { window: string; door: string }

/**
 * One instanced mesh and the cells its instances draw, so a raycast hit (mesh + instanceId) maps back to
 * the world. Each block shape lives in one of these; a whole plate of blocks is a handful of draws.
 */
class Layer {
  cells: Cell[] = []
  constructor(readonly mesh: InstancedMesh, readonly pickable: boolean) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.count = 0
    mesh.castShadow = true
    mesh.receiveShadow = true
    // Instances move inside the plate's box, so the mesh's own bounds never decide culling.
    mesh.frustumCulled = false
  }
  begin(): void {
    this.cells = []
  }
  add(cell: Cell, m: Matrix4, color?: Color): void {
    const i = this.cells.length
    this.mesh.setMatrixAt(i, m)
    if (color) this.mesh.setColorAt(i, color)
    this.cells.push(cell)
  }
  commit(): void {
    this.mesh.count = this.cells.length
    // three CACHES an instanced mesh's bounds on its first raycast — with an empty plate that is an
    // empty sphere, and every later tap misses every block (measured: the eraser could hit nothing).
    this.mesh.computeBoundingSphere()
    this.mesh.computeBoundingBox()
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
}

/**
 * Horizon mode: ONE 2×2-cell checker tile, repeated, mipmapped and anisotropic — so the whole build area
 * stays crisp out to where the squares get smaller than a pixel (owner N24MG: "the entire buildable area
 * non-blurred"). The plate's one-texel-per-cell texture can't do that: unfiltered it shimmers far out.
 */
function checkerTile(px = 16, soft = false): Texture {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'
  g.fillRect(px / 2, 0, px / 2, px / 2)
  g.fillRect(0, px / 2, px / 2, px / 2)
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  // Soft: a coarse tile magnified with LINEAR filtering, so each square's edge melts over a quarter of
  // a cell — the "super subtle blur" outside the build area (owner N24MG), same squares, same colour.
  t.magFilter = soft ? LinearFilter : NearestFilter
  t.minFilter = LinearMipmapLinearFilter
  return t
}

/**
 * One ring of hills round the world: a band from just under the ground up to a smooth, seeded ridge —
 * a sum of a few periodic waves (so it closes on itself), its height in DEGREES above the horizon as
 * seen from the middle. Shaded from `foot` to `top` (a hint of light on the ridges); flat, no lighting —
 * distance flattens hills. Fixed in the world: panning (±64) against a radius of hundreds gives a gentle,
 * natural parallax.
 */
function hillRing(r: { radius: number; minDeg: number; maxDeg: number; foot: string; top: string; seed: number }): BufferGeometry {
  const N = 360
  const rand = (() => {
    let s = r.seed * 9301 + 49297
    return () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  })()
  const waves = [3, 5, 7, 11, 17, 23].map((k, i) => ({ k, a: (0.4 + rand()) / (1 + i * 0.35), p: rand() * Math.PI * 2 }))
  const sum = waves.reduce((t, w) => t + w.a, 0)
  const lo = Math.tan((r.minDeg * Math.PI) / 180) * r.radius
  const hi = Math.tan((r.maxDeg * Math.PI) / 180) * r.radius
  const foot = new Color(r.foot), top = new Color(r.top), c = new Color()
  const pos: number[] = []
  const col: number[] = []
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2
    // 0…1, softened toward rounded tops (a smoothstep of the wave sum).
    let v = waves.reduce((t, w) => t + w.a * Math.sin(w.k * a + w.p), 0) / sum * 0.5 + 0.5
    v = v * v * (3 - 2 * v)
    const h = lo + (hi - lo) * v
    const x = Math.cos(a) * r.radius, z = Math.sin(a) * r.radius
    pos.push(x, -2, z, x, h, z)
    c.copy(foot)
    col.push(c.r, c.g, c.b)
    c.copy(foot).lerp(top, 0.5 + 0.5 * v)
    col.push(c.r, c.g, c.b)
  }
  const idx: number[] = []
  for (let i = 0; i < N; i++) {
    const b = i * 2
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}

/** A contact shadow: darkest under the block's middle, fading out just past its edges (a rounded square). */
function contactTexture(px = 64): Texture {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!
  const img = g.createImageData(px, px)
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    // Distance from the centre in a soft "squircle" norm, 0 at the middle, 1 at the quad's edge.
    const u = Math.abs((x + 0.5) / px * 2 - 1), v = Math.abs((y + 0.5) / px * 2 - 1)
    const d = Math.pow(Math.pow(u, 4) + Math.pow(v, 4), 0.25)
    // Full under the block (d ≤ 0.5 = its edge on a 2-cell quad), fading out half a block beyond it.
    const a = d < 0.52 ? 1 : Math.max(0, 1 - (d - 0.52) / 0.48)
    const o = (y * px + x) * 4
    img.data[o] = 40
    img.data[o + 1] = 50
    img.data[o + 2] = 30
    img.data[o + 3] = Math.round(Math.pow(a, 1.6) * 0.62 * 255)
  }
  g.putImageData(img, 0, 0)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

/** How far the sun disc sits from the camera (inside the sky dome, beyond the mountains). */
const SUN_DIST = 1300

/**
 * The unit direction towards the sun, `elevDeg` above the horizon: `BLOCK_SUN.leftDeg` left of where the
 * start view looks (so it's in view on entering), one compass direction for the disc and the light alike.
 */
function sunDir(elevDeg: number): { x: number; y: number; z: number } {
  return skyDir(BLOCK_SUN.leftDeg, elevDeg)
}

/** The unit direction `leftDeg` left of where the start view looks and `elevDeg` above the horizon. */
function skyDir(leftDeg: number, elevDeg: number): { x: number; y: number; z: number } {
  const a = CAMERA.horizonHome.azimuth
  const fwd = { x: -Math.sin(a), z: -Math.cos(a) }
  const left = { x: -Math.cos(a), z: Math.sin(a) }
  const l = (leftDeg * Math.PI) / 180
  const h = { x: Math.cos(l) * fwd.x + Math.sin(l) * left.x, z: Math.cos(l) * fwd.z + Math.sin(l) * left.z }
  const e = (elevDeg * Math.PI) / 180
  return { x: h.x * Math.cos(e), y: Math.sin(e), z: h.z * Math.cos(e) }
}

/** A small seeded random (0…1), so the clouds and trees are the same every visit. */
function seeded(seed: number): () => number {
  let s = seed * 9301 + 49297
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280)
}

/** How far the clouds sit from the camera: in front of the sun (1300), behind the mountains (900). */
const CLOUD_DIST = 1250

/**
 * One cloud: overlapping round puffs, each a radial gradient that fades to nothing, so the edge is soft
 * like the sun's glow — no outline, no hard silhouette. Bigger puffs in the middle, a flattish base, and a
 * hint of blue-grey on the underside. Gradients only: `ctx.filter` blur is Safari 18+.
 */
function cloudTexture(seed: number, w = 256, h = 128): Texture {
  const rand = seeded(seed)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  const n = 6 + Math.floor(rand() * 4)
  const base = h * 0.66
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    const r = h * (0.16 + 0.2 * Math.sin(Math.PI * t)) * (0.85 + 0.35 * rand())
    const x = w * (0.17 + 0.66 * t) + (rand() - 0.5) * w * 0.05
    const y = base - r * (0.35 + 0.3 * rand())
    const grd = g.createRadialGradient(x, y, 0, x, y, r)
    grd.addColorStop(0, 'rgba(255,255,255,0.95)')
    grd.addColorStop(0.5, 'rgba(255,255,255,0.75)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  // The underside: a soft blue-grey, only where there is cloud.
  g.globalCompositeOperation = 'source-atop'
  const shade = g.createLinearGradient(0, h * 0.3, 0, h * 0.8)
  shade.addColorStop(0, `${BLOCK_CLOUDS.color}00`)
  shade.addColorStop(1, BLOCK_CLOUDS.shade)
  g.fillStyle = shade
  g.fillRect(0, 0, w, h)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

/**
 * The trees: seeded clumps of round, soft-edged tree shapes standing on the grass in front of the near
 * hills, each a flat card facing the middle of the world. ONE geometry, ONE draw, unlit (like the hills).
 */
function treeRing(): BufferGeometry {
  const T = BLOCK_TREES
  const rand = seeded(T.seed)
  const foot = new Color(T.foot), top = new Color(T.top), trunk = new Color(T.trunk), c = new Color()
  const pos: number[] = []
  const col: number[] = []
  const idx: number[] = []
  const tan = (deg: number) => Math.tan((deg * Math.PI) / 180) * T.radius
  const tree = (a: number, r: number, hgt: number) => {
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r
    // The card's sideways axis: the tangent of the ring at this point.
    const rx = -Math.sin(a), rz = Math.cos(a)
    const at = (u: number, y: number) => [cx + rx * u, y, cz + rz * u]
    // Trunk: a short, narrow quad.
    const tw = hgt * 0.07, th = hgt * 0.32
    let b = pos.length / 3
    for (const [u, y] of [[-tw, -1], [tw, -1], [tw, th], [-tw, th]]) {
      pos.push(...at(u, y))
      col.push(trunk.r, trunk.g, trunk.b)
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
    // Canopy: a slightly lumpy ellipse (triangle fan), shaded from its foot to its top.
    const ry = hgt * 0.4, rxw = hgt * (0.26 + rand() * 0.08), cy = hgt - ry
    const N = 18
    const lumps = [2 + Math.floor(rand() * 3), rand() * Math.PI * 2]
    b = pos.length / 3
    pos.push(...at(0, cy))
    c.copy(foot).lerp(top, 0.55)
    col.push(c.r, c.g, c.b)
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * Math.PI * 2
      const k = 1 + 0.06 * Math.sin(lumps[0] * t + lumps[1])
      const y = cy + Math.sin(t) * ry * k
      pos.push(...at(Math.cos(t) * rxw * k, y))
      c.copy(foot).lerp(top, Math.min(1, Math.max(0, (y - (cy - ry)) / (2 * ry))))
      col.push(c.r, c.g, c.b)
      if (i > 0) idx.push(b, b + i, b + i + 1)
    }
  }
  for (let k = 0; k < T.clumps; k++) {
    const a0 = rand() * Math.PI * 2
    const n = 2 + Math.floor(rand() * 5)
    for (let i = 0; i < n; i++) {
      const a = a0 + (i - n / 2) * (0.006 + rand() * 0.006)
      const r = T.radius + (rand() - 0.5) * 30
      tree(a, r, tan(T.minDeg + (T.maxDeg - T.minDeg) * rand()))
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}

/** The sun: a warm core with a soft glow fading to nothing — no rays, no glare (owner: "super simple"). */
function sunTexture(px = 128): Texture {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2)
  r.addColorStop(0, BLOCK_SUN.color)
  r.addColorStop(0.3, BLOCK_SUN.color)
  r.addColorStop(0.38, `${BLOCK_SUN.glow}cc`)
  r.addColorStop(0.62, `${BLOCK_SUN.glow}33`)
  r.addColorStop(1, `${BLOCK_SUN.glow}00`)
  g.fillStyle = r
  g.fillRect(0, 0, px, px)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

/** `a` blended toward `b` by `t` (0…1), as a hex colour — the checker's tint over the grass, baked. */
function mix(a: string, b: string, t: number): string {
  return `#${new Color(a).lerp(new Color(b), t).getHexString()}`
}

/** Horizon ground: the 2×2-cell checker in two GROUND colours (the grid baked into the grass, no layer). */
function groundTile(light: string, dark: string, soft: boolean): Texture {
  const px = soft ? 8 : 16
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!
  g.fillStyle = light
  g.fillRect(0, 0, px, px)
  g.fillStyle = dark
  g.fillRect(px / 2, 0, px / 2, px / 2)
  g.fillRect(0, px / 2, px / 2, px / 2)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = soft ? LinearFilter : NearestFilter
  t.minFilter = LinearMipmapLinearFilter
  return t
}

export interface BlockSceneOptions {
  canvas: HTMLCanvasElement
  islandSize: number
  heightCap: number
  /** The owner's window and door renders (URLs). */
  faces: FaceArt
  /** Svær: grass to the horizon, a soft sky, a panned camera — no plate (owner G9BA8). */
  horizon?: boolean
  /** The GPU went away: show the static studio; the world state is untouched. */
  onContextLost?: () => void
  /** The GPU came back: the caller re-applies the world (`setBlocks`) and the pose. */
  onContextRestored?: () => void
}

export class BlockScene {
  readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(CAMERA.fovDeg, 1, 0.1, 400)
  private readonly raycaster = new Raycaster()
  private readonly cubeGeo: RoundedBoxGeometry
  private readonly cubeMat: MeshStandardMaterial
  private readonly cubes: Layer
  private readonly windows: Layer
  /** The contact shadows under boxes on the ground (not pickable). */
  private readonly contact: Layer
  /** One layer per material box: its painted surface on the rounded cube. */
  private readonly materials: Record<MaterialKind, Layer>
  private readonly doors: Layer
  private readonly layers: Layer[]
  private readonly textures: Texture[] = []
  private readonly island: Mesh
  /** Horizon mode: the grass outside the build area (also ground for a pick, which then bounces). */
  private readonly outside: Mesh | null = null
  private readonly horizon: boolean
  /** Horizon mode: the sky dome (it follows the camera). */
  private readonly sky: Mesh | null = null
  private readonly sun: Mesh | null = null
  private readonly clouds: { mesh: Mesh; dir: { x: number; y: number; z: number } }[] = []

  /** The key light's place relative to the look-at point: towards the sun, `lightDeg` up, `r` away. */
  private sunOffset(r: number): Vector3 {
    const d = sunDir(BLOCK_SUN.lightDeg)
    return new Vector3(d.x * r, d.y * r, d.z * r)
  }
  private readonly groundPlane = new Plane(new Vector3(0, 1, 0), 0)
  private readonly ghosts: Mesh[]
  private readonly key: DirectionalLight
  private readonly half: number
  private readonly canvas: HTMLCanvasElement
  private pose: Pose = { ...CAMERA.home }
  private fit = 10
  private width = 1
  private height = 1
  /** CSS px of the stage covered by floating controls (header, panel): the plate centres in the rest. */
  private insets = { top: 0, right: 0, bottom: 0, left: 0 }
  private pending = 0
  private animation = 0
  private disposed = false
  private lost = false
  /** Frames actually drawn since mount — the render-on-demand evidence (`data-blocks-frames`). */
  frames = 0
  private readonly onLost: (e: Event) => void
  private readonly onRestored: () => void

  constructor(private readonly opts: BlockSceneOptions) {
    const { canvas, islandSize, heightCap } = opts
    this.canvas = canvas
    this.half = (islandSize - 1) / 2
    // NO preserveDrawingBuffer (perf pass 2026-11-28): it makes WebKit copy the whole buffer every frame
    // instead of swapping it. The feedback screenshot (snapdom) copies this canvas LATER than the frame,
    // which with a cleared buffer came out as empty sky (F6FB9) — so `snapshot()` draws a fresh frame and
    // reads it in the same task, and BlockStage shows that picture in the canvas's place for the capture.
    // NO antialias either: MSAA at this size was ~20% of a frame plus a large multisample buffer, and at
    // DPR 1.5 the clay's soft, rounded edges hide the difference.
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'default' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP))
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFSoftShadowMap
    // The key light never moves with the camera, so the shadow map changes ONLY when the blocks do:
    // `setBlocks` re-arms it. Redrawing it every frame of a turn doubled the per-frame draw work.
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.shadowMap.needsUpdate = true

    this.horizon = !!opts.horizon
    // EVERY level is outdoors now (owner 2026-11-07): Let's plate stands on the grass under the same sky,
    // hills and sun as the open world of Normal and Svær. (The beige studio is gone.)
    {
      // ----- the horizon: a SUBTLE sky dome (pale blue overhead, near-white at its foot) and a haze of
      // the same foot colour, so the grass melts into the sky with no hard line (owner G9BA8).
      // A tighter depth range: the camera never comes closer than ~10 units (zoomMin × fit).
      this.camera.near = 0.5
      this.camera.far = SKY_RADIUS * 2
      const dome = new SphereGeometry(SKY_RADIUS, 32, 16)
      const pos = dome.getAttribute('position')
      const top = new Color(BLOCK_SKY.top), foot = new Color(BLOCK_SKY.horizon), c = new Color()
      const cols = new Float32Array(pos.count * 3)
      for (let i = 0; i < pos.count; i++) {
        c.copy(foot).lerp(top, Math.pow(Math.max(0, pos.getY(i) / SKY_RADIUS), 0.6))
        cols.set([c.r, c.g, c.b], i * 3)
      }
      dome.setAttribute('color', new Float32BufferAttribute(cols, 3))
      this.sky = new Mesh(dome, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false }))
      this.sky.name = 'sky'
      this.sky.renderOrder = -1
      this.scene.add(this.sky)
      this.scene.background = foot
      // No fog: the horizon is a sharp line and the sky is clear (owner BNCW4).
      // The hills close it in (far ring first, so the near one draws over it).
      for (const ring of BLOCK_HILLS) {
        const hills = new Mesh(hillRing(ring), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false }))
        hills.name = 'hills'
        this.scene.add(hills)
      }
      const trees = new Mesh(treeRing(), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false }))
      trees.name = 'trees'
      this.scene.add(trees)
      // The clouds: still billboards at "infinity" (they ride with the camera, like the sun), drawn
      // after the sun so one can pass in front of it, and behind the opaque hills by depth. Three
      // shapes, shared.
      const shapes = [0, 1, 2].map((i) => cloudTexture(101 + i * 17))
      this.textures.push(...shapes)
      const cloudMats = shapes.map((map) => new MeshBasicMaterial({ map, transparent: true, opacity: BLOCK_CLOUDS.opacity, depthWrite: false, fog: false, side: DoubleSide }))
      const quad = new PlaneGeometry(1, 1)
      for (const cl of BLOCK_CLOUDS.list) {
        const m = new Mesh(quad, cloudMats[cl.seed % shapes.length])
        const wide = 2 * Math.tan((cl.w * Math.PI) / 360) * CLOUD_DIST
        m.scale.set(cl.seed % 2 ? -wide : wide, wide * 0.5, 1)
        m.renderOrder = -0.4
        m.name = 'cloud'
        this.scene.add(m)
        this.clouds.push({ mesh: m, dir: skyDir(cl.az, cl.elev) })
      }
    }

    // ----- light: hemisphere + one key from the top-left (the art style's key light) + one soft shadow
    // On the horizon the sun is in FRONT (so it's in view), which leaves the faces towards the child out
    // of its light: a little more sky fill keeps them bright, and a warmer, stronger sun makes the
    // shadows (towards the child) read clearly.
    this.scene.add(new HemisphereLight(0xfffaf0, 0x9a8a76, 1.7))
    this.scene.add(new AmbientLight(0xffffff, 0.45))
    this.key = new DirectionalLight(0xfff3dc, 1.8)
    // On the horizon the shadow covers the VIEW, not the world, and travels with the look-at point.
    const reach = this.horizon ? SHADOW_REACH : islandSize * 0.95 + heightCap * 0.4
    {
      // From the sun's direction; far enough out that the whole plate (Let) or the view (the open world) is lit.
      this.key.position.copy(this.sunOffset(SUN_LIGHT_DIST))
      // The disc: a soft glow on a billboard at "infinity" (it rides with the camera like the sky).
      const glow = sunTexture()
      this.textures.push(glow)
      const sun = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, fog: false }))
      // Sized so the whole glow fits in the start view's sky with the disc up high (owner: "a bit higher").
      const size = Math.tan((6.2 * Math.PI) / 180) * SUN_DIST
      sun.scale.set(size, size, 1)
      sun.renderOrder = -0.5
      sun.name = 'sun'
      this.scene.add(sun)
      this.sun = sun
    }
    this.key.castShadow = true
    this.key.shadow.mapSize.set(1024, 1024)
    // Tight enough that a block's shadow starts AT its foot (owner 2026-11-07: blocks "look floating" —
    // a wide blur and a large normal bias opened a light gap between a block and its shadow).
    this.key.shadow.radius = 3
    this.key.shadow.bias = -0.0003
    this.key.shadow.normalBias = 0.012
    Object.assign(this.key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: SUN_LIGHT_DIST * 2 + heightCap * 2 })
    this.key.shadow.camera.updateProjectionMatrix()
    this.scene.add(this.key)
    this.scene.add(this.key.target)

    // ----- the plate: a clay slab resting on the floor (it casts its own soft shadow onto it). Per-face
    // materials: [+x, −x, +y top, −y bottom, +z, −z].
    if (this.horizon) {
      // ----- the ground: ONE plane of the plate's sage, far past the haze. Building stops at the build
      // area's edge, marked by a thin darker strip just outside it (owner: "a subtle indicator").
      // The checker is painted INTO the ground (owner 2026-11-07: "it flickers a lot when dragging,
      // rotating, panning"): a separate grid layer a hair above the grass z-fought with it far out, where
      // the depth buffer can't tell 5 mm apart — so there is no layer. The build area is one plane with the
      // crisp tile; the grass outside is another with the softened tile, clipped where the build area is.
      const b = islandSize / 2
      const inTile = groundTile(BLOCK_PLATE.top, mix(BLOCK_PLATE.top, BLOCK_PLATE.checker, BLOCK_PLATE.checkerAlpha), false)
      const outTile = groundTile(BLOCK_PLATE.top, mix(BLOCK_PLATE.top, BLOCK_PLATE.checker, BLOCK_PLATE.checkerAlpha * BLOCK_OUTSIDE_GRID), true)
      const aniso = Math.min(ANISO_CAP, this.renderer.capabilities.getMaxAnisotropy())
      inTile.anisotropy = outTile.anisotropy = aniso
      inTile.repeat.set(islandSize / 2, islandSize / 2)
      outTile.repeat.set(GROUND / 2, GROUND / 2)
      this.textures.push(inTile, outTile)
      // SUBDIVIDED (owner NGNDA: a curved wedge of grid went missing, zoomed in after a drag): a few giant
      // triangles crossing the camera's near plane get their texture garbled on the iPad's GPU. Small tiles don't.
      this.island = new Mesh(new PlaneGeometry(islandSize, islandSize, islandSize / 8, islandSize / 8).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: inTile, roughness: 0.95, metalness: 0 }))
      this.island.receiveShadow = true
      this.island.name = 'island'
      this.scene.add(this.island)
      const outMat = new MeshStandardMaterial({ map: outTile, roughness: 0.95, metalness: 0 })
      outMat.clippingPlanes = [new Plane(new Vector3(-1, 0, 0), -b), new Plane(new Vector3(1, 0, 0), -b), new Plane(new Vector3(0, 0, -1), -b), new Plane(new Vector3(0, 0, 1), -b)]
      outMat.clipIntersection = true
      this.renderer.localClippingEnabled = true
      this.outside = new Mesh(new PlaneGeometry(GROUND, GROUND, GROUND / 48, GROUND / 48).rotateX(-Math.PI / 2), outMat)
      this.outside.receiveShadow = true
      this.outside.name = 'island-outside'
      this.scene.add(this.outside)
      const wEdge = 0.35
      // The edge lies ON the grass, drawn in front of it by a depth offset (not a height that z-fights).
      const edgeMat = new MeshBasicMaterial({ color: BLOCK_EDGE, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
      for (const [w, d, x, z] of [[islandSize + 2 * wEdge, wEdge, 0, -b - wEdge / 2], [islandSize + 2 * wEdge, wEdge, 0, b + wEdge / 2], [wEdge, islandSize, -b - wEdge / 2, 0], [wEdge, islandSize, b + wEdge / 2, 0]]) {
        const strip = new Mesh(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), edgeMat)
        strip.position.set(x, 0, z)
        strip.name = 'edge'
        this.scene.add(strip)
      }
    } else {
      // Let: the plate stands on PLAIN grass, a shade deeper than the plate — no squares outside it, so the
      // plate is plainly the place to build.
      const grass = new Mesh(new PlaneGeometry(GROUND, GROUND, GROUND / 48, GROUND / 48).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: mix(BLOCK_PLATE.top, BLOCK_PLATE.checker, 0.3), roughness: 0.95, metalness: 0 }))
      grass.position.y = -SLAB_DEPTH
      grass.receiveShadow = true
      grass.name = 'grass'
      this.scene.add(grass)
      const span = islandSize + 0.4
      const topMat = new MeshStandardMaterial({ color: BLOCK_PLATE.top, roughness: 0.95, metalness: 0 })
      const s = new MeshStandardMaterial({ color: BLOCK_PLATE.side, roughness: 0.95, metalness: 0 })
      const bottomMat = new MeshStandardMaterial({ color: BLOCK_PLATE.bottom, roughness: 1, metalness: 0 })
      this.island = new Mesh(new RoundedBoxGeometry(span, SLAB_DEPTH, span, 3, 0.18), [s, s, topMat, bottomMat, s, s])
      this.island.position.y = -SLAB_DEPTH / 2
      this.island.receiveShadow = true
      this.island.castShadow = true
      this.island.name = 'island'
      this.scene.add(this.island)
    }

    // ----- the squares: a checker a hair above the top, DARKER than the plate (research 2026-11-07: a
    // faint light grid on a pale plate was the hard-to-see one, JYJ5F)
    // On the horizon: the WHOLE build area carries the full grid, crisp (N24MG); the grass outside it
    // carries the same grid at a fraction of its strength — "the same surface, a hint" — cut out where the
    // build area is (clipIntersection: clipped only where a point is inside all four edges).
    // The plate's checker: the smooth 2×2 tile (mipmapped, anisotropic) — one texel per cell, unfiltered,
    // made every square's edge crawl while the plate turned (owner: "it flickers a lot"). A depth offset,
    // not just height, keeps it in front of the slab's top.
    if (!this.horizon) {
      const chk = checkerTile()
      chk.anisotropy = Math.min(ANISO_CAP, this.renderer.capabilities.getMaxAnisotropy())
      chk.repeat.set(islandSize / 2, islandSize / 2)
      this.textures.push(chk)
      const chkMat = new MeshBasicMaterial({ map: chk, color: BLOCK_PLATE.checker, opacity: BLOCK_PLATE.checkerAlpha, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
      const checker = new Mesh(new PlaneGeometry(islandSize, islandSize).rotateX(-Math.PI / 2).translate(0, 0.006, 0), chkMat)
      checker.name = 'checker'
      this.scene.add(checker)
    }

    // ----- the blocks: one instanced mesh per SHAPE, colour per instance, a shared seeded clay grain
    const redraw = () => this.requestRender()
    const grain = clayNormalMap()
    const wTex = loadTexture(opts.faces.window, redraw)
    const dTex = loadTexture(opts.faces.door, redraw)
    this.textures.push(grain, wTex, dTex)
    const clay = (extra: Partial<ConstructorParameters<typeof MeshStandardMaterial>[0]> = {}) =>
      new MeshStandardMaterial({ roughness: 0.88, metalness: 0, normalMap: grain, normalScale: new Vector2(CLAY_GRAIN, CLAY_GRAIN), ...extra })
    this.cubeGeo = new RoundedBoxGeometry(1, 1, 1, 2, RADIUS)
    this.cubeMat = clay()
    // Sized to what the world can hold: the cells on a plate, MAX_BLOCKS on the horizon ground.
    const capacity = Math.min(islandSize * islandSize * heightCap, MAX_BLOCKS)
    const inst = (geo: BufferGeometry, mat: Material | Material[], colored: boolean) => {
      const m = new InstancedMesh(geo, mat, capacity)
      if (colored) m.setColorAt(0, new Color(1, 1, 1))
      return m
    }
    // Panels: the render on the two big faces, a clay frame colour on the edges. Box groups are
    // [+x, −x, +y, −y, +z, −z], so the faces are the last two.
    const panel = (frame: string, face: Texture) => {
      const edge = clay({ color: frame })
      const front = new MeshStandardMaterial({ map: face, roughness: 0.8, metalness: 0 })
      return [edge, edge, edge, edge, front, front]
    }
    this.cubes = new Layer(inst(this.cubeGeo, this.cubeMat, true), true)
    this.windows = new Layer(inst(new BoxGeometry(0.98, 0.98, PANEL_DEPTH).translate(0, 0, PANEL_OUT), panel(WINDOW_FRAME, wTex), false), true)
    // A door spans 2×3 cells (owner 6BC2N): drawn once from its anchor (bottom-left from the front), so the
    // shape reaches one cell to the local right (+x) and two up.
    this.doors = new Layer(inst(new BoxGeometry(DOOR_W - 0.1, DOOR_H - 0.04, PANEL_DEPTH).translate((DOOR_W - 1) / 2, (DOOR_H - 1) / 2, PANEL_OUT), panel(DOOR_FRAME, dTex), false), true)
    const mats = {} as Record<MaterialKind, Layer>
    for (const k of MATERIAL_KINDS) {
      const map = materialTexture(k)
      this.textures.push(map)
      const glass = k === 'glass'
      const mat = glass
        ? new MeshStandardMaterial({ map, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.6, depthWrite: false })
        : clay({ map, roughness: k === 'metal' ? 0.45 : 0.85, metalness: k === 'metal' ? 0.35 : 0 })
      const layer = new Layer(inst(this.cubeGeo, mat, false), true)
      // Glass lets the light through: no hard shadow under a see-through box.
      if (glass) layer.mesh.castShadow = false
      mats[k] = layer
    }
    this.materials = mats
    // CONTACT SHADOWS: a soft dark patch on the ground under every box that stands on it — the darkening
    // where an object meets the floor is what makes it look grounded (owner: they "look floating"). One
    // instanced quad per box, no lights, no shadow pass; drawn ON the ground by a depth offset.
    const aoTex = contactTexture()
    this.textures.push(aoTex)
    const aoMat = new MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
    this.contact = new Layer(inst(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), aoMat, false), false)
    this.contact.mesh.castShadow = false
    this.contact.mesh.receiveShadow = false
    this.layers = [this.cubes, ...MATERIAL_KINDS.map((k) => mats[k]), this.windows, this.doors, this.contact]
    for (const l of this.layers) this.scene.add(l.mesh)

    // ----- the ghosts: where a block would land (a door needs two), or what the eraser would take
    this.ghosts = Array.from({ length: DOOR_W * DOOR_H }, () => {
      const g = new Mesh(this.cubeGeo, new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }))
      g.visible = false
      g.renderOrder = 2
      this.scene.add(g)
      return g
    })

    // ----- context loss (§4.1): preventDefault so it CAN come back; truth stays in the pure world
    this.onLost = (ev: Event) => {
      ev.preventDefault()
      this.lost = true
      cancelAnimationFrame(this.pending)
      this.pending = 0
      opts.onContextLost?.()
    }
    this.onRestored = () => {
      this.lost = false
      opts.onContextRestored?.()
      this.requestRender()
    }
    canvas.addEventListener('webglcontextlost', this.onLost, false)
    canvas.addEventListener('webglcontextrestored', this.onRestored, false)
  }

  private centre(c: Cell): Vector3 {
    return new Vector3(c.x - this.half, c.y + 0.5, c.z - this.half)
  }

  /** Redraw the blocks from the world. */
  /** The cells of the block being moved (it floats, `LIFT`), and how far it has risen right now. */
  private lifted = new Set<string>()
  private liftY = 0
  private liftAnim = 0
  private lastList: { cell: Cell; block: Block }[] = []
  private ghostState: { cells: Cell[] | null; tint: string | null; halo: boolean } = { cells: null, tint: null, halo: false }

  /**
   * The block being moved floats (owner 2026-11-07: holding must already LOOK like dragging). A new pick-up
   * rises over `LIFT_MS`; following the finger keeps it up; null puts it down. Frames run only while it rises.
   */
  setLifted(cells: Cell[] | null): void {
    const was = this.lifted.size > 0
    this.lifted = new Set((cells ?? []).map((c) => `${c.x},${c.y},${c.z}`))
    cancelAnimationFrame(this.liftAnim)
    this.liftAnim = 0
    if (!this.lifted.size) {
      this.liftY = 0
    } else if (!was) {
      const t0 = performance.now()
      const tick = (now: number) => {
        if (this.disposed) return
        const t = Math.min(1, (now - t0) / LIFT_MS)
        this.liftY = LIFT * (1 - (1 - t) * (1 - t))
        this.drawLift()
        this.liftAnim = t < 1 ? requestAnimationFrame(tick) : 0
      }
      this.liftY = 0
      this.liftAnim = requestAnimationFrame(tick)
      return
    }
    this.drawLift()
  }

  private drawLift(): void {
    this.setBlocks(this.lastList)
    this.setGhost(this.ghostState.cells, this.ghostState.tint, this.ghostState.halo)
  }

  setBlocks(list: { cell: Cell; block: Block }[]): void {
    this.lastList = list
    const m = new Matrix4()
    const col = new Color()
    for (const l of this.layers) l.begin()
    for (const { cell, block } of list) {
      if (block.anchor) continue // a door is drawn once, from its anchor
      const p = this.centre(cell)
      if (this.lifted.has(`${cell.x},${cell.y},${cell.z}`)) p.y += this.liftY
      // Turn the +z-facing shape to the block's facing, then move it to its cell.
      m.makeRotationY(facingAngle(block.facing)).setPosition(p.x, p.y, p.z)
      // A box on the ground gets its contact shadow (panels are thin, they don't need one).
      if (cell.y === 0 && (block.kind === 'cube' || isMaterial(block.kind))) {
        const q = this.centre(cell)
        // 1 cm up as well as the depth offset: WebKit drew it UNDER the grass with the offset alone.
        this.contact.add(cell, new Matrix4().makeTranslation(q.x, 0.012, q.z))
      }
      switch (block.kind as BlockKind) {
        case 'cube':
          this.cubes.add(cell, m, col.set(CRAYON_HEX[block.color]))
          break
        case 'window':
          this.windows.add(cell, m)
          break
        case 'door':
          this.doors.add(cell, m)
          break
        default:
          if (isMaterial(block.kind)) this.materials[block.kind].add(cell, m)
      }
    }
    for (const l of this.layers) l.commit()
    this.renderer.shadowMap.needsUpdate = true
    this.requestRender()
  }

  /**
   * Show where a block would land (one cell, or a door's two), or what the eraser would take — or hide
   * it (null). `tint` is the colour the ghost wears.
   */
  setGhost(cells: Cell[] | null, tint: string | null, halo = false): void {
    this.ghostState = { cells, tint, halo }
    let changed = false
    // A HALO (a block being moved, T59B2) is a faint, slightly larger shell, so the block inside it —
    // its real look — stays visible; the placing ghost is a half-opaque cell of the held colour.
    const scale = halo ? 1.12 : 1
    const opacity = halo ? 0.3 : 0.5
    this.ghosts.forEach((g, i) => {
      const c = cells?.[i]
      if (!c || !tint) {
        if (g.visible) changed = true
        g.visible = false
        return
      }
      const p = this.centre(c)
      // The halo floats with the block it wraps.
      if (halo && this.lifted.has(`${c.x},${c.y},${c.z}`)) p.y += this.liftY
      const mat = g.material as MeshBasicMaterial
      if (!g.visible || !g.position.equals(p) || mat.color.getHexString() !== new Color(tint).getHexString() || g.scale.x !== scale) changed = true
      g.position.copy(p)
      g.scale.setScalar(scale)
      mat.opacity = opacity
      mat.color.set(tint)
      g.visible = true
    })
    if (changed) this.requestRender()
  }

  getPose(): Pose {
    return { ...this.pose }
  }

  setPose(p: Pose): void {
    this.stopAnimation()
    this.applyPose(p)
  }

  private applyPose(p: Pose): void {
    const moved = (p.tx ?? 0) !== (this.pose.tx ?? 0) || (p.tz ?? 0) !== (this.pose.tz ?? 0)
    this.pose = { ...p }
    const target = this.horizon ? { x: p.tx ?? 0, y: TARGET.y, z: p.tz ?? 0 } : TARGET
    const c = cameraPosition(p, target, this.fit)
    this.camera.position.set(c.x, c.y, c.z)
    this.camera.lookAt(target.x, target.y, target.z)
    // The sky and the sun sit at "infinity": they ride with the camera, on every level.
    this.sky?.position.copy(this.camera.position)
    if (this.sun) {
      const d = sunDir(BLOCK_SUN.discDeg)
      this.sun.position.set(this.camera.position.x + d.x * SUN_DIST, this.camera.position.y + d.y * SUN_DIST, this.camera.position.z + d.z * SUN_DIST)
      this.sun.lookAt(this.camera.position)
    }
    const cam = this.camera.position
    for (const { mesh, dir } of this.clouds) {
      mesh.position.set(cam.x + dir.x * CLOUD_DIST, cam.y + dir.y * CLOUD_DIST, cam.z + dir.z * CLOUD_DIST)
      mesh.lookAt(cam)
    }
    // PANNING COST (the heaviest thing a pan did): the shadow covers ±SHADOW_REACH round where it was last
    // drawn, so a pan redraws it only once the view has travelled SHADOW_STEP — not on every frame. A
    // gesture's end re-centres it exactly (`settleShadow`).
    if (this.horizon && moved) {
      const t = { x: target.x, z: target.z }
      if (Math.hypot(t.x - this.shadowAt.x, t.z - this.shadowAt.z) > SHADOW_STEP) this.centreShadow(t)
    }
    this.requestRender()
  }

  private shadowAt = { x: 0, z: 0 }
  private centreShadow(t: { x: number; z: number }): void {
    this.shadowAt = { ...t }
    this.key.position.copy(this.sunOffset(SUN_LIGHT_DIST)).add(new Vector3(t.x, 0, t.z))
    this.key.target.position.set(t.x, 0, t.z)
    this.key.target.updateMatrixWorld()
    this.renderer.shadowMap.needsUpdate = true
  }

  /** A pan (or the glide home) ended: centre the shadow on the view once, exactly. */
  settleShadow(): void {
    if (!this.horizon) return
    const t = { x: this.pose.tx ?? 0, z: this.pose.tz ?? 0 }
    if (t.x === this.shadowAt.x && t.z === this.shadowAt.z) return
    this.centreShadow(t)
    this.requestRender()
  }

  /** Is this the Svær horizon ground (panning on)? */
  get isHorizon(): boolean {
    return this.horizon
  }

  /**
   * Horizon mode: slide the ground so the point under `from` ends up under `to` (stage CSS px) — the
   * child GRABS the ground with two fingers. Clamped to the build area. Returns the new pose.
   */
  pan(from: { x: number; y: number }, to: { x: number; y: number }): Pose {
    if (!this.horizon) return this.getPose()
    const a = this.groundAt(from)
    const b = this.groundAt(to)
    if (!a || !b) return this.getPose()
    const next = clampTarget({ ...this.pose, tx: (this.pose.tx ?? 0) - (b.x - a.x), tz: (this.pose.tz ?? 0) - (b.z - a.z) }, this.opts.islandSize / 2)
    this.setPose(next)
    return next
  }

  /** Where a stage point meets the ground — null near the horizon, where a hair of finger is miles of grass. */
  private groundAt(pt: { x: number; y: number }): Vector3 | null {
    const ndc = new Vector2((pt.x / this.width) * 2 - 1, -(pt.y / this.height) * 2 + 1)
    this.raycaster.setFromCamera(ndc, this.camera)
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, new Vector3())
    if (!hit) return null
    // Relative to how far out the camera is — zoomed out over the whole world, the grabbed ground is far too.
    return hit.distanceTo(this.camera.position) > this.fit * Math.max(1, this.pose.zoom) * 4 ? null : hit
  }

  /** Ease to a pose over `ms` — frames run only for the length of the move. */
  animateTo(to: Pose, ms: number = CAMERA.stepMs, done?: () => void): void {
    this.stopAnimation()
    const from = this.getPose()
    const t0 = performance.now()
    const tick = (now: number) => {
      if (this.disposed) return
      const t = Math.min(1, (now - t0) / ms)
      this.pose = lerpPose(from, to, t)
      this.applyPose(this.pose)
      if (t < 1) this.animation = requestAnimationFrame(tick)
      else {
        this.animation = 0
        this.pose = { ...to }
        this.settleShadow()
        done?.()
      }
    }
    this.animation = requestAnimationFrame(tick)
  }

  get animating(): boolean {
    return this.animation !== 0
  }

  private stopAnimation(): void {
    if (this.animation) cancelAnimationFrame(this.animation)
    this.animation = 0
  }

  /** The stage's CSS size changed: buffer = CSS × DPR (≤ cap), the camera re-fits the plate (§4.13). */
  resize(cssW: number, cssH: number): void {
    this.width = Math.max(1, Math.round(cssW))
    this.height = Math.max(1, Math.round(cssH))
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP))
    this.renderer.setSize(this.width, this.height, false)
    this.refit()
  }

  /**
   * The stage is the whole screen with controls floating over it (owner 2026-11-06). Tell the scene
   * which edges they cover: the plate is fitted to, and centred in, the free rectangle — the canvas still
   * draws (and picks) under the controls, so a turned or zoomed build never ends at a hard edge.
   */
  setInsets(i: { top: number; right: number; bottom: number; left: number }): void {
    const n = { top: Math.max(0, i.top), right: Math.max(0, i.right), bottom: Math.max(0, i.bottom), left: Math.max(0, i.left) }
    if (n.top === this.insets.top && n.right === this.insets.right && n.bottom === this.insets.bottom && n.left === this.insets.left) return
    this.insets = n
    this.refit()
  }

  private refit(): void {
    const { width: w, height: h, insets: i } = this
    const aspect = w / h
    this.camera.aspect = aspect
    // Shift the image so the look-at point lands on the free rectangle's centre (setViewOffset with a
    // full-size window is a pure translation of the projection; raycasting honours it).
    this.camera.setViewOffset(w, h, (i.right - i.left) / 2, (i.bottom - i.top) / 2, w, h)
    this.camera.updateProjectionMatrix()
    const fill = { x: 0.92 * Math.max(0.2, (w - i.left - i.right) / w), y: 0.92 * Math.max(0.2, (h - i.top - i.bottom) / h) }
    // The plate (its slab, plus two layers of building) fills the free area at zoom 1, judged from the
    // starting angle — so the fit never changes while the child turns (no pulsing plate).
    // On the horizon there is no plate to fit: a VIEW_HALF box around the look-at point fills the view.
    const box = this.horizon ? { half: VIEW_HALF, bottom: 0, top: 2 } : { half: this.opts.islandSize / 2 + 0.2, bottom: -SLAB_DEPTH, top: 2 }
    this.fit = fitBox(this.horizon ? CAMERA.home : CAMERA.plateHome, box, TARGET, aspect, fill)
    this.applyPose(this.pose)
  }

  /**
   * Where a point of a cell lands on the stage, in CSS px (probe aid: rung 1/2 drivers aim at real squares
   * instead of guessing). `fy` 0 = the cell's floor, 1 = its top; x/z are the cell's centre.
   */
  project(c: Cell, fy = 0): { x: number; y: number } {
    const p = this.centre(c)
    p.y += fy - 0.5
    p.project(this.camera)
    return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height }
  }

  /**
   * What a stage point (CSS px inside the canvas) lands on: a block's face, or the plate's top. Null over
   * the studio, the plate's sides or nothing at all.
   */
  pick(x: number, y: number, ignore: Cell[] = []): Target | null {
    const skip = new Set(ignore.map((c) => `${c.x},${c.y},${c.z}`))
    const ndc = new Vector2((x / this.width) * 2 - 1, -(y / this.height) * 2 + 1)
    this.raycaster.setFromCamera(ndc, this.camera)
    const pickable = this.layers.filter((l) => l.pickable)
    const grounds = this.outside ? [this.island, this.outside] : [this.island]
    const hits = this.raycaster.intersectObjects([...pickable.map((l) => l.mesh), ...grounds] as Object3D[], false)
    const m = new Matrix4()
    for (const h of hits) {
      const layer = pickable.find((l) => l.mesh === h.object)
      if (layer && h.instanceId !== undefined && h.face) {
        let cell = layer.cells[h.instanceId]
        if (!cell) continue
        // The block being moved is drawn where it would land; the finger must see THROUGH it.
        if (skip.has(`${cell.x},${cell.y},${cell.z}`)) continue
        // The face normal is in the SHAPE's frame: turn it by the instance's rotation (a door facing west
        // is a rotated panel). The resolver still rounds it to one axis (rounded edges skew it).
        layer.mesh.getMatrixAt(h.instanceId, m)
        const n = h.face.normal.clone().transformDirection(m)
        // A door is ONE mesh over six cells: the cell is wherever the hit lies (a hair inside the face).
        if (layer === this.doors) {
          const q = h.point.clone().addScaledVector(n, -0.02)
          cell = { x: Math.round(q.x + this.half), y: Math.floor(q.y), z: Math.round(q.z + this.half) }
        }
        return { on: 'block', cell, normal: { x: n.x, y: n.y, z: n.z } }
      }
      if (grounds.includes(h.object as Mesh)) {
        if (h.point.y < -0.05) return null // a side of the slab, not its top
        const cx = Math.floor(h.point.x + this.half + 0.5)
        const cz = Math.floor(h.point.z + this.half + 0.5)
        return { on: 'island', x: cx, z: cz }
      }
    }
    return null
  }

  /** Ask for ONE frame. Many asks inside one frame collapse to one draw. */
  requestRender(): void {
    if (this.pending || this.disposed || this.lost) return
    this.pending = requestAnimationFrame(() => {
      this.pending = 0
      this.render()
    })
  }

  /**
   * The current view as a JPEG data URL, for the feedback screenshot: without preserveDrawingBuffer the
   * buffer is only readable in the task that drew it, so draw a frame and read it right away.
   */
  snapshot(): string | null {
    if (this.disposed || this.lost) return null
    try {
      this.render()
      return this.canvas.toDataURL('image/jpeg', 0.9)
    } catch {
      return null
    }
  }

  private render(): void {
    if (this.disposed || this.lost) return
    this.renderer.render(this.scene, this.camera)
    this.frames++
    this.canvas.dataset.blocksFrames = String(this.frames)
  }

  /** Everything goes: geometries, materials, the renderer, the context, the buffer (§4.1). */
  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    cancelAnimationFrame(this.pending)
    cancelAnimationFrame(this.liftAnim)
    this.stopAnimation()
    this.canvas.removeEventListener('webglcontextlost', this.onLost, false)
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored, false)
    // three (r186) keeps ONE module-level texture, the DFG lookup table every MeshStandardMaterial
    // samples. Each renderer that uploads it adds a `dispose` listener to it, and renderer.dispose() never
    // removes that — so every closed game (renderer, programs, GL context) stayed reachable from the
    // module (heap snapshot: one WebGL2 context + two shader strings per open). Dispatching its dispose
    // makes every renderer drop it; the next renderer simply uploads it again.
    const props = this.renderer.properties.get(this.cubeMat) as { uniforms?: { dfgLUT?: { value?: Texture | null } } }
    props.uniforms?.dfgLUT?.value?.dispose()
    this.scene.traverse((o) => {
      const mesh = o as Mesh
      mesh.geometry?.dispose()
      const mat = mesh.material
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
      else mat?.dispose()
    })
    for (const l of this.layers) l.mesh.dispose()
    // Materials don't own their maps: the grain, the faces and the checker go explicitly.
    for (const t of this.textures) t.dispose()
    this.key.shadow.map?.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.canvas.width = 0
    this.canvas.height = 0
  }
}
