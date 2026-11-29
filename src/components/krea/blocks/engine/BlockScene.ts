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
// floating island, no painted landscape, ONE plain plate (2026-11-07, J8PYR: no themes). Doors (2×3) and
// windows (2×2) are thin panels, centred in the wall line or hung on a wall's face (PRD-04 §4.2); the
// roof, fence, stairs, trees, animals and people are clay models from `models.ts`; ponds and paths are
// flat tile quarters on the ground.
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
  CircleGeometry,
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
  Euler,
  Quaternion,
  Frustum,
  Sphere,
  CustomBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  type Material,
  type Texture,
  type Object3D,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { blockCells, DOOR_H, DOOR_W, MATERIAL_KINDS, MAX_BLOCKS, isMaterial, ridgeAlongX, type Block, type BlockKind, type Cell, type MaterialKind, type Target } from '../blockWorld.ts'
import { isVehicle, pieceInfo } from '../blockKinds.ts'
import { laneOf, ROAD_EDGE_INSET, roadMarks } from '../roadMarks.ts'
import { DRIFTERS, driftAt, isDrifter, settleAt } from '../drift.ts'
import { bridgeDeck, buildModel, fenceParts, FLAG, flagCloth, MODEL_KINDS, roofPrism, steppingStones, tileQuarter, windowParts } from './models.ts'
import { paintGrassTop, soilFill } from '../materialArt.ts'
import { rng } from '../../canvas/brushes.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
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
/**
 * Edge rounding, as a share of a cell. Two stacked rounded blocks make a V-groove that the top light turns
 * into a light ledge over a dark gap (owner 2026-11-28: "the gap between the rows … fix it all over"):
 * the clay cube keeps only a soft round, the MATERIAL boxes are near-sharp so a wall reads as one surface
 * (their painted joints — mortar, plank seams — already meet across blocks).
 */
const RADIUS = 0.035
const MATERIAL_RADIUS = 0.01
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
/** A HUNG panel sits at the BACK of its cell, against the wall it was tapped onto (owner QHYV8: nothing
 * replaces a block, so a window tapped onto a wall must sit ON the wall). Every other panel stands centred
 * in its cell — in the wall line (PRD-04 §4.2, HFXG8). The offset is in the instance matrix, not the shape. */
const PANEL_OUT = -(0.5 - PANEL_DEPTH / 2 - 0.01)
/**
 * The roof's OVERHANG (owner 2026-11-28: "leap out a bit more over the wall, like roofs on houses"): the eaves
 * drop ROOF_EAVE below the wall top and so reach ROOF_EAVE past the walls along the 45° slope — the slope
 * still meets the wall's top edge, so nothing floats — and the gable ends stick out ROOF_GABLE.
 */
const ROOF_EAVE = 0.34
/** The pond's ripple frames per second while it is awake, and how long it stays awake after a touch. */
const WATER_FPS = 20
const ROOF_GABLE = 0.3
/** The placing pop and the turning spin (PRD-04 §2b): short, bounded frames. */
const PIECE_ANIM_MS = 160
/** Ground tiles lie this far above the ground (plus a depth offset): WebKit drew decals under the grass on the offset alone. */
const TILE_Y = 0.012
const TILE_LOOK: Record<'water' | 'path', { color: string; roughness: number }> = { water: { color: '#6FBFE6', roughness: 0.18 }, path: { color: '#D8C49A', roughness: 0.95 } }
/**
 * The GROUND SURFACES (PRD-05): each a painted texture (code, seeded). Natural ones round their outer corners
 * where no neighbour of the same kind is (they melt into one lawn, one bed, one beach); built ones stay square.
 * Water is its own shader; the bridge shows water under its deck; stepping stones are stones on the ground.
 */
type Surface = 'path' | 'grass' | 'soil' | 'sand' | 'snow' | 'asphalt' | 'paving'
const SURFACES: Surface[] = ['path', 'grass', 'soil', 'sand', 'snow', 'asphalt', 'paving']
const ROUNDED = new Set<BlockKind>(['water', 'path', 'grass', 'soil', 'sand', 'snow', 'bridge'])
/** The bridge's deck stands this high: a piece on it stands on the planks. */
const BRIDGE_DECK = 0.08
/** Draws `f` at (x, y) and its eight wrapped copies, so a blob over an edge comes back on the other side (seamless). */
const wrapped = (px: number, f: (x: number, y: number) => void) => (x: number, y: number) => {
  for (const dx of [-px, 0, px]) for (const dy of [-px, 0, px]) f(x + dx, y + dy)
}
// Each tile QUARTER wears the picture turned its own way (`quarterAngle`), so these must read the same in any
// rotation: small soft mottles + fine grain, nothing directional and nothing big (a big blob or a ripple
// line turned four ways reads as a doily / cracked mud - seen 2026-11-29).
/** A soft round mottle at (x, y), wrapped so the picture repeats without a seam. */
const mottle = (g: CanvasRenderingContext2D, px: number, color: string, rad: number) =>
  wrapped(px, (x, y) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad)
    gr.addColorStop(0, color)
    gr.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'))
    g.fillStyle = gr
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  })
/**
 * SNOW (owner 2026-11-29: "make it look more like snow"): cool blue-white (the warm sun turned a plain white
 * cream), soft blue hollows and bright mounds, fine crystals and a few glints - not a flat white sheet.
 */
function paintSnow(g: CanvasRenderingContext2D, px: number, r: () => number): void {
  g.fillStyle = '#E4ECF7'
  g.fillRect(0, 0, px, px)
  for (let i = 0; i < 40; i++) mottle(g, px, 'rgba(140,168,210,0.13)', px * (0.05 + r() * 0.07))(r() * px, r() * px)
  for (let i = 0; i < 40; i++) mottle(g, px, 'rgba(255,255,255,0.45)', px * (0.04 + r() * 0.06))(r() * px, r() * px)
  for (let i = 0; i < 320; i++) {
    g.fillStyle = r() < 0.45 ? 'rgba(150,176,214,0.4)' : 'rgba(255,255,255,0.95)'
    g.fillRect(r() * px, r() * px, 1, 1)
  }
  // Glints: a tiny bright cross here and there.
  for (let i = 0; i < 4; i++) {
    const x = Math.floor(r() * px), y = Math.floor(r() * px)
    g.fillStyle = '#FFFFFF'
    g.fillRect(x - 1, y, 3, 1)
    g.fillRect(x, y - 1, 1, 3)
  }
}
/**
 * SAND (owner 2026-11-29: "more texture or just look more like sand"): warm golden, mottled lighter and
 * darker, dense two-tone grain and the odd dark speck - the look of a beach seen from above.
 */
function paintSand(g: CanvasRenderingContext2D, px: number, r: () => number): void {
  g.fillStyle = '#E6CB8E'
  g.fillRect(0, 0, px, px)
  for (let i = 0; i < 22; i++) mottle(g, px, 'rgba(196,152,86,0.3)', px * (0.06 + r() * 0.08))(r() * px, r() * px)
  for (let i = 0; i < 22; i++) mottle(g, px, 'rgba(255,240,200,0.45)', px * (0.05 + r() * 0.08))(r() * px, r() * px)
  for (let i = 0; i < 900; i++) {
    const v = r()
    g.fillStyle = v < 0.45 ? 'rgba(160,118,58,0.32)' : v < 0.93 ? 'rgba(255,248,226,0.55)' : 'rgba(110,86,60,0.5)'
    g.fillRect(r() * px, r() * px, 1, 1)
  }
}
function surfaceTexture(k: Surface, px = 64): Texture {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!
  const r = rng(4400 + SURFACES.indexOf(k))
  const speck = (base: string, n: number, spread: number, size = 2) => {
    g.fillStyle = base
    g.fillRect(0, 0, px, px)
    for (let i = 0; i < n; i++) {
      const v = (r() - 0.5) * spread
      g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`
      g.fillRect(r() * px, r() * px, size, size)
    }
  }
  if (k === 'grass') paintGrassTop(g, px)
  else if (k === 'soil') soilFill(g, r)
  else if (k === 'sand') paintSand(g, px, r)
  else if (k === 'snow') paintSnow(g, px, r)
  else if (k === 'asphalt') speck('#5E6266', 300, 0.25, 1.5)
  else if (k === 'path') speck('#D8C49A', 120, 0.22, 2.5)
  else {
    // Paving: one light slab per quarter tile (four per tile), a darker joint at its edges.
    g.fillStyle = '#B9B3A8'
    g.fillRect(0, 0, px, px)
    g.fillStyle = '#CFCAC0'
    g.fillRect(2, 2, px - 4, px - 4)
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(0,0,0,${r() * 0.06})`
      g.fillRect(2 + r() * (px - 6), 2 + r() * (px - 6), 2, 2)
    }
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  // A quarter's UVs run 0…0.5: twice over, one whole picture per quarter.
  t.repeat.set(2, 2)
  return t
}
/**
 * The POND (owner 2026-11-28: "the water looks a bit unnatural ... frogs and ducks seem to be hovering"): a
 * muddy BANK rim round the water (the same quarters, a little larger, under it), a soft ripple texture with
 * a sheen, and a piece standing in the water SINKS into it - the ground cuts its body at the waterline, a
 * faint ripple ring round it - so a duck swims and a frog sits in the pond instead of standing on a sheet.
 */
const POND_BANK = { color: '#8E8F5C', scale: 1.16 } as const
const POND_SINK: Partial<Record<BlockKind, number>> = { duck: 0.17, frog: 0.13, hen: 0.08, boat: 0.04, fish: 0.01 }
const POND_SINK_DEFAULT = 0.1
/**
 * GROUNDING (owner 2026-11-28: "all new elements seem to be hovering"): every model gets the soft contact
 * shadow the boxes have, sized to its foot - thin legs alone cast a sun shadow that falls off to one side,
 * which reads as floating. The contact quad is 2x2 cells with the block's edge at its middle ring, so a
 * scale of 0.5 hugs a ~half-cell foot.
 */
const CONTACT_SCALE: Partial<Record<BlockKind, number>> = {
  appleTree: 0.55, pine: 0.6, bush: 0.75, flower: 0.22, rock: 0.75, stairs: 1,
  cow: 0.6, pig: 0.55, sheep: 0.55, horse: 0.6, hen: 0.34, dog: 0.45, cat: 0.38, rabbit: 0.38, duck: 0.38, frog: 0.42,
  sunflower: 0.26, mushroom: 0.3, car: 0.55, tractor: 0.58, bike: 0.4, bench: 0.62, lamp: 0.22, swing: 1.1, slide: 1.1,
  sandbox: 0.7, trampoline: 0.62, flag: 0.2, mailbox: 0.24, tent: 0.75,
  man: 0.3, woman: 0.3, boy: 0.25, girl: 0.25, baby: 0.24, grandma: 0.3, grandpa: 0.3, fence: 0.5, golf: 0.6,
}
/**
 * WATERY (owner 2026-11-28: "looks better but too stiff and not watery"): the pond's colour is painted per
 * build from how far each spot is from the shore (shallow turquoise at the bank, deep blue in the middle),
 * two ripple layers DRIFT with time and make glints where they cross, and the surface takes more of the sky
 * at a low angle (fresnel). Time moves on every frame the scene draws — a turn, a pan, a placing — and the
 * scene still draws nothing at rest (render on demand): the water moves when the child does.
 */
const POND = { shallow: '#93D7EE', deep: '#2E82C2', sky: '#CFE6F5', ppc: 8 } as const
/** Ripple streaks: light lines on black, tiling (seeded: the same every redraw). */
function waterTexture(px = 128): Texture {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!
  g.fillStyle = '#000000'
  g.fillRect(0, 0, px, px)
  const rand = seeded(91)
  for (let i = 0; i < 9; i++) {
    const x = rand() * px, y = rand() * px, w = px * (0.18 + rand() * 0.22)
    const grd = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
    grd.addColorStop(0, 'rgba(255,255,255,0)')
    grd.addColorStop(0.5, 'rgba(255,255,255,1)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(x - w / 2, y, w, 2.2)
  }
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  return t
}
/**
 * Roof TILES (review 2026-11-28: seen straight on, a plain slope read as a flat slab of colour): rows of soft
 * scalloped tiles, white so the roof's own colour tints them; a shade darker towards the eave.
 */
function roofTexture(px = 128): Texture {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!
  const shade = g.createLinearGradient(0, 0, 0, px)
  shade.addColorStop(0, '#E4E4E4')
  shade.addColorStop(1, '#FFFFFF')
  g.fillStyle = shade
  g.fillRect(0, 0, px, px)
  const rows = 5, h = px / rows, w = px / 6
  for (let r = 0; r < rows; r++) {
    const y = r * h
    g.fillStyle = 'rgba(0,0,0,0.16)'
    g.fillRect(0, y, px, 2)
    for (let i = 0; i <= 6; i++) {
      const x = i * w + (r % 2 ? w / 2 : 0)
      g.fillStyle = 'rgba(0,0,0,0.09)'
      g.fillRect(x, y, 1.5, h)
    }
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.wrapS = RepeatWrapping
  return t
}
/** Dannebrog, painted in code: red with the white cross, its upright 12/37 from the hoist, 4/28 wide. */
function dannebrogTexture(w = 148, h = 112): Texture {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  g.fillStyle = '#C8102E'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#FFFFFF'
  const bar = (h * 4) / 28
  g.fillRect((w * 12) / 37, 0, bar, h)
  g.fillRect(0, h / 2 - bar / 2, w, bar)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}
/** The waterline ring round a piece standing in the pond: a soft pale ring, transparent elsewhere. */
function rippleTexture(px = 64): Texture {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(px / 2, px / 2, px * 0.2, px / 2, px / 2, px / 2)
  r.addColorStop(0, 'rgba(255,255,255,0)')
  r.addColorStop(0.45, 'rgba(240,250,255,0.75)')
  r.addColorStop(0.62, 'rgba(240,250,255,0.25)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, px, px)
  const t = new CanvasTexture(c)
  // Uploaded PREMULTIPLIED (UVB6M): un-premultiplying a canvas's near-transparent pixels sprayed coloured speckles.
  t.premultiplyAlpha = true
  t.colorSpace = SRGBColorSpace
  return t
}
/** A tile quarter's turn for the quadrant (sx, sz) — the shape is built in (+x, −z). */
const quarterAngle = (sx: number, sz: number): number => (sx > 0 ? (sz < 0 ? 0 : 1.5 * Math.PI) : sz < 0 ? 0.5 * Math.PI : Math.PI)
/** easeOutBack: the pop overshoots a hair and settles. */
const popScale = (t: number): number => {
  const c1 = 1.70158, c3 = c1 + 1
  return 0.55 + 0.45 * (1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2))
}
const DOOR_FRAME = '#6B4423'
/** How strongly the seeded clay grain bends the light. Subtle (owner: "subtle clay"). */
const CLAY_GRAIN = 0.18

/** The door's painted face (the window is built in code, with see-through glass). */
export type FaceArt = { door: string }
/** A piece as the ghost shows it: its anchor and the block standing there. */
/** `wide`: a road piece - the ghost spans its three cells across, centred on `anchor`. */
export type GhostPiece = { anchor: Cell; block: Block; wide?: boolean }

/**
 * One instanced mesh and the cells its instances draw, so a raycast hit (mesh + instanceId) maps back to
 * the world. Each block shape lives in one of these; a whole plate of blocks is a handful of draws.
 */
class Layer {
  cells: Cell[] = []
  /** Every cell of a multi-cell piece's instance (door, window, tree, roof …), so a hit finds the cell it lies in. */
  parts: (Cell[] | null)[] = []
  private drawn = 0
  constructor(readonly mesh: InstancedMesh, readonly pickable: boolean) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.count = 0
    mesh.visible = false
    mesh.castShadow = true
    mesh.receiveShadow = true
    // Instances move inside the plate's box, so the mesh's own bounds never decide culling.
    mesh.frustumCulled = false
  }
  begin(): void {
    this.cells = []
    this.parts = []
  }
  /** Adds an instance; its index, or -1 when the buffer is full. */
  add(cell: Cell, m: Matrix4, color?: Color, parts: Cell[] | null = null): number {
    const i = this.cells.length
    if (i >= this.mesh.instanceMatrix.count) return -1 // never past the buffer (MAX_BLOCKS bounds the world)
    this.mesh.setMatrixAt(i, m)
    if (color) this.mesh.setColorAt(i, color)
    this.cells.push(cell)
    this.parts.push(parts)
    return i
  }
  commit(): void {
    const n = this.cells.length
    // An empty layer is skipped outright (PRD-04 §4.8): ~30 piece layers, most empty, each a draw setup
    // per pass otherwise — and an untouched empty layer uploads nothing.
    if (n === 0 && this.drawn === 0) return
    this.drawn = n
    this.mesh.count = n
    this.mesh.visible = n > 0
    // three CACHES an instanced mesh's bounds on its first raycast — with an empty plate that is an
    // empty sphere, and every later tap misses every block (measured: the eraser could hit nothing).
    this.mesh.computeBoundingSphere()
    this.mesh.computeBoundingBox()
    // Upload only the instances in use: the buffers are sized to MAX_BLOCKS, ~192 KB each.
    this.mesh.instanceMatrix.clearUpdateRanges()
    this.mesh.instanceMatrix.addUpdateRange(0, Math.max(1, n) * 16)
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.clearUpdateRanges()
      this.mesh.instanceColor.addUpdateRange(0, Math.max(1, n) * 3)
      this.mesh.instanceColor.needsUpdate = true
    }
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
  // Uploaded PREMULTIPLIED (UVB6M): un-premultiplying a canvas's near-transparent pixels sprayed coloured speckles.
  t.premultiplyAlpha = true
  t.colorSpace = SRGBColorSpace
  return t
}

/**
 * Blend a PREMULTIPLIED texture as such (staging UVB6M, "the top of the sky looks pixelated"): a soft canvas
 * picture (cloud, sun glow, ripple, contact shadow) is stored premultiplied; uploading it straight made the
 * browser divide by near-zero alpha and spray coloured speckles over the fading edges. Upload premultiplied
 * (`premultiplyAlpha` on the texture) and blend ONE / ONE−SRC_ALPHA — without three's own shader multiply,
 * which would square the alpha. (A cloud's opacity rides in its colour so rgb and alpha agree.)
 */
function premultiplied<M extends MeshBasicMaterial>(m: M): M {
  m.blending = CustomBlending
  m.blendSrc = OneFactor
  m.blendDst = OneMinusSrcAlphaFactor
  m.blendSrcAlpha = OneFactor
  m.blendDstAlpha = OneMinusSrcAlphaFactor
  return m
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
  // Uploaded PREMULTIPLIED (UVB6M): un-premultiplying a canvas's near-transparent pixels sprayed coloured speckles.
  t.premultiplyAlpha = true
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
  // Uploaded PREMULTIPLIED (UVB6M): un-premultiplying a canvas's near-transparent pixels sprayed coloured speckles.
  t.premultiplyAlpha = true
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
  /**
   * A floater wants to SWIM from its cell to the free water cell next to it (owner 2026-11-29: they roam the
   * whole pond). The caller moves it in the world (`relocate`) and answers true, or false (busy, refused).
   */
  onSwim?: (from: Cell, to: Cell) => boolean
}

export class BlockScene {
  readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(CAMERA.fovDeg, 1, 0.1, 400)
  private readonly raycaster = new Raycaster()
  private readonly cubeGeo: RoundedBoxGeometry
  /** The material boxes' shape: near-sharp, so a wall of them has no grooves. */
  private readonly materialGeo: RoundedBoxGeometry
  private readonly cubeMat: MeshStandardMaterial
  private readonly cubes: Layer
  private readonly windows: Layer
  /** The window's see-through glass (its own transparent layer). */
  private readonly windowGlass: Layer
  /** The contact shadows under boxes on the ground (not pickable). */
  private readonly contact: Layer
  /** One layer per material box: its painted surface on the rounded cube. */
  private readonly materials: Record<MaterialKind, Layer>
  private readonly doors: Layer
  /** The clay models (PRD-04): per kind, the fixed-colour part and (flower) the part that wears the picked colour. */
  private readonly models = new Map<BlockKind, { fixed: Layer; tinted?: Layer }>()
  /** The flag's cloth, waving (owner 2026-11-28: "make the flag wave naturally"). */
  private readonly flagCloth: Layer
  private readonly flagMat: MeshStandardMaterial
  /** Fences: a post per cell, a half rail towards each neighbour it joins (corners, crossings). */
  private readonly fencePosts: Layer
  private readonly fenceRails: Layer
  private readonly fenceStraight: BufferGeometry
  /** Every roof: one unit prism, scaled to its span by the instance matrix. */
  private readonly roofs: Layer
  /** Ponds and paths: square and rounded quarters per tile kind (not pickable — a tap there is the ground). */
  private readonly tiles: Record<'water' | 'path', { square: Layer; round: Layer }>
  /** The other ground surfaces, square and rounded quarters each; the bridge deck; stepping stones; asphalt lines. */
  private readonly surfaces = new Map<Surface, { square: Layer; round: Layer }>()
  private readonly bridges: Layer
  private readonly stones: Layer
  private readonly roadLines: Layer
  private readonly roadTeeth: Layer
  /** "x,z" of every bridge — a piece there stands on its planks. */
  private bridgeCells = new Set<string>()
  /** A vehicle in a road's outer cell is drawn in the middle of its LANE (a quarter cell in), by cell "x,z". */
  private laneShift = new Map<string, { x: number; z: number }>()
  /**
   * FLOATERS drifting on the pond (owner 2026-11-29, `drift.ts`): each one's instances, re-drawn on the
   * pond's own frames - the world never changes. `floatSince`: when each started (it eases in).
   */
  private floaters: { cell: Cell; block: Block; entries: { layer: Layer; i: number }[]; ripple: number }[] = []
  private floatSince = new Map<string, number>()
  private floatFree = new Set<string>()
  private floatShadowAt = 0
  /** Swims under way, by the cell swum TO: where it was drawn when it set off, when, how long, its heading. */
  private swims = new Map<string, { x: number; z: number; t0: number; dur: number; heading: number }>()
  /** When each floater next sets off (a rest of several seconds between swims). */
  private nextSwim = new Map<string, number>()
  /** Probe aid: roaming off (a driver that taps fixed cells), or every floater due now. */
  private roaming = true
  private swimSoon = false
  setRoaming(on: boolean, soon = false): void {
    this.roaming = on
    this.swimSoon = soon
    if (soon) for (const k of this.nextSwim.keys()) this.nextSwim.set(k, 0)
  }
  private readonly reduceMotion = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  /** The pond's bank rim, and the ripple rings round pieces standing in it. */
  private readonly bank: { square: Layer; round: Layer }
  private readonly ripples: Layer
  /** "x,z" of every water tile, as last drawn - what sinks a piece into the pond. */
  private water = new Set<string>()
  /** The pond's depth picture over the whole build area, repainted only when the water changes. */
  private readonly pondCanvas: HTMLCanvasElement
  private readonly pondTex: CanvasTexture
  private pondKey = ''
  private readonly waterUniforms = { uTime: { value: 0 } }
  private readonly modelMat: MeshStandardMaterial
  private readonly roofMat: MeshStandardMaterial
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
  /** The GHOST is the piece itself, see-through (PRD-04 §2b): one mesh, its shape swapped per piece. */
  private readonly ghost: Mesh
  private readonly ghostGeos = new Map<string, BufferGeometry>()
  /** The piece popping in or spinning round right now (bounded frames), by its anchor's key. */
  private anim: { key: string; kind: 'pop' | 'spin'; t: number } | null = null
  private pieceAnim = 0
  /** The pond's and the flag's own frames. */
  private waterAnim = 0
  /** Where the things that move by themselves are: a sphere per water tile and per flag cloth. */
  private livelySpheres: { x: number; y: number; z: number; r: number }[] = []
  private readonly frustum = new Frustum()
  private readonly viewProj = new Matrix4()
  private readonly probeSphere = new Sphere()

  /**
   * LIVELY WATER AND FLAGS (owner 2026-11-28: "only move when in frame but then always — I don't mind the
   * battery"): while a pond or a flag is IN THE VIEW and the page shows, the ripples drift and the flag waves
   * at WATER_FPS, always; turn away from them or leave the app and the scene draws nothing again. The ticker
   * draws with `render()` directly; it starts on any requested frame (a camera move brings them into view).
   */
  /** Is there anything that moves by itself — a pond, a flag? */
  private lively(): boolean {
    return this.livelySpheres.length > 0
  }

  /** Is any pond tile or flag inside the camera's view right now? */
  private livelyInView(): boolean {
    this.camera.updateMatrixWorld()
    this.viewProj.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.viewProj)
    for (const s of this.livelySpheres) {
      this.probeSphere.center.set(s.x, s.y, s.z)
      this.probeSphere.radius = s.r
      if (this.frustum.intersectsSphere(this.probeSphere)) return true
    }
    return false
  }

  private wakeWater(): void {
    if (this.waterAnim || this.disposed || this.lost || !this.lively()) return
    let last = 0
    const tick = (now: number) => {
      const alive = !this.disposed && !this.lost && this.lively() && document.visibilityState !== 'hidden' && this.livelyInView()
      if (alive && now - last >= 1000 / WATER_FPS && !this.pending) {
        last = now
        if (this.floaters.length) this.driftFloaters()
        this.render()
      }
      this.waterAnim = alive ? requestAnimationFrame(tick) : 0
    }
    this.waterAnim = requestAnimationFrame(tick)
  }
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
      const cloudMats = shapes.map((map) => premultiplied(new MeshBasicMaterial({ map, color: new Color(BLOCK_CLOUDS.opacity, BLOCK_CLOUDS.opacity, BLOCK_CLOUDS.opacity), transparent: true, opacity: BLOCK_CLOUDS.opacity, depthWrite: false, fog: false, side: DoubleSide })))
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
      const sun = new Mesh(new PlaneGeometry(1, 1), premultiplied(new MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, fog: false })))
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
    const dTex = loadTexture(opts.faces.door, redraw)
    this.textures.push(grain, dTex)
    const clay = (extra: Partial<ConstructorParameters<typeof MeshStandardMaterial>[0]> = {}) =>
      new MeshStandardMaterial({ roughness: 0.88, metalness: 0, normalMap: grain, normalScale: new Vector2(CLAY_GRAIN, CLAY_GRAIN), ...extra })
    this.cubeGeo = new RoundedBoxGeometry(1, 1, 1, 2, RADIUS)
    this.materialGeo = new RoundedBoxGeometry(1, 1, 1, 1, MATERIAL_RADIUS)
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
    // A window spans 2×2 (PRD-04), a door 2×3 (owner 6BC2N): drawn once from the anchor (bottom-left from
    // the front), so the shape reaches to the local right (+x) and up, its foot ON the floor (no hover). CENTRED
    // in depth: a hung one is moved to the back of its cell by its instance matrix.
    // The window: a code-built frame + a GLASS pane in a see-through material, like the glass box.
    const win = windowParts()
    this.windows = new Layer(inst(win.frame, clay({ vertexColors: true }), false), true)
    this.windowGlass = new Layer(inst(win.glass, new MeshStandardMaterial({ color: '#BFE6F5', roughness: 0.12, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false }), false), true)
    this.windowGlass.mesh.castShadow = false
    this.doors = new Layer(inst(new BoxGeometry(DOOR_W, DOOR_H, PANEL_DEPTH).translate((DOOR_W - 1) / 2, -0.5 + DOOR_H / 2, 0), panel(DOOR_FRAME, dTex), false), true)
    // The clay models: ONE vertex-coloured clay material for all of them (one shader program); a tinted
    // part is white and takes its instance colour.
    this.modelMat = clay({ vertexColors: true })
    const modelLayers: Layer[] = []
    for (const k of MODEL_KINDS) {
      const model = buildModel(k)!
      const fixed = new Layer(inst(model.fixed, this.modelMat, false), true)
      const tinted = model.tinted ? new Layer(inst(model.tinted, this.modelMat, true), true) : undefined
      this.models.set(k, { fixed, tinted })
      modelLayers.push(fixed, ...(tinted ? [tinted] : []))
    }
    // THE FLAG WAVES: a wave runs from the pole to the free end, growing along the cloth (the hoist stays
    // fixed), a second, quicker ripple on top, a slight sag at the fly end, and the folds shaded light/dark.
    // It moves on the same awake frames as the pond (`wakeWater`), never on its own loop.
    const flagTex = dannebrogTexture()
    this.textures.push(flagTex)
    this.flagMat = new MeshStandardMaterial({ map: flagTex, side: DoubleSide, roughness: 0.85, metalness: 0 })
    this.flagMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.waterUniforms.uTime
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying float vFold;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float fx = clamp((transformed.x - ${FLAG.x0.toFixed(3)}) / ${FLAG.L.toFixed(3)}, 0.0, 1.0);
          float ph = transformed.x * 3.4 - uTime * 3.1;
          float wave = sin(ph) * 0.6 + sin(transformed.x * 6.3 - uTime * 4.7 + transformed.y * 1.8) * 0.22;
          transformed.z += wave * 0.17 * fx;
          transformed.x -= 0.06 * fx * (1.0 - cos(ph)) * 0.5;
          transformed.y -= 0.06 * fx * fx;
          vFold = cos(ph) * fx;`,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vFold;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.9 + 0.12 * vFold;')
    }
    this.flagCloth = new Layer(inst(flagCloth(), this.flagMat, false), true)
    this.flagCloth.mesh.castShadow = false
    const fence = fenceParts()
    this.fencePosts = new Layer(inst(fence.post, this.modelMat, false), true)
    this.fenceRails = new Layer(inst(fence.half, this.modelMat, false), true)
    this.fenceStraight = fence.straight
    modelLayers.push(this.fencePosts, this.fenceRails, this.flagCloth)
    const tiles = roofTexture()
    tiles.repeat.set(3, 1)
    this.textures.push(tiles)
    this.roofMat = clay({ vertexColors: true, map: tiles })
    this.roofs = new Layer(inst(roofPrism(), this.roofMat, true), true)
    const streaks = waterTexture()
    this.pondCanvas = document.createElement('canvas')
    this.pondCanvas.width = this.pondCanvas.height = Math.max(8, islandSize * POND.ppc)
    this.pondTex = new CanvasTexture(this.pondCanvas)
    this.pondTex.colorSpace = SRGBColorSpace
    this.pondTex.flipY = false
    this.textures.push(streaks, this.pondTex)
    const waterMat = new MeshStandardMaterial({ color: '#FFFFFF', roughness: TILE_LOOK.water.roughness, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    const half = (islandSize - 1) / 2
    waterMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.waterUniforms, {
        uPond: { value: this.pondTex },
        uStreaks: { value: streaks },
        uPondOffset: { value: half + 0.5 },
        uPondSize: { value: islandSize },
        uSky: { value: new Color(POND.sky) },
      })
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vPondXZ;')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec4 pondWorld = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            pondWorld = instanceMatrix * pondWorld;
          #endif
          vPondXZ = (modelMatrix * pondWorld).xz;`,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec2 vPondXZ;
          uniform sampler2D uPond;
          uniform sampler2D uStreaks;
          uniform float uTime;
          uniform float uPondOffset;
          uniform float uPondSize;
          uniform vec3 uSky;`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          vec3 pondCol = texture2D(uPond, (vPondXZ + uPondOffset) / uPondSize).rgb;
          float r1 = texture2D(uStreaks, vPondXZ * 0.42 + vec2(uTime * 0.035, uTime * 0.021)).r;
          float r2 = texture2D(uStreaks, vec2(-vPondXZ.y, vPondXZ.x) * 0.29 + vec2(-uTime * 0.026, uTime * 0.032) + 0.37).r;
          float fres = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.5);
          diffuseColor.rgb = mix(pondCol, uSky, 0.55 * fres) + vec3(0.16 * r1 + 0.1 * r2 + 0.35 * r1 * r2);`,
        )
    }
    const tileLayer = (k: 'water' | 'path', round: boolean) => {
      const mat = k === 'water' ? waterMat : new MeshStandardMaterial({ color: TILE_LOOK[k].color, roughness: TILE_LOOK[k].roughness, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
      const l = new Layer(inst(tileQuarter(round), mat, false), false)
      l.mesh.castShadow = false
      return l
    }
    this.tiles = { water: { square: tileLayer('water', false), round: tileLayer('water', true) }, path: { square: tileLayer('path', false), round: tileLayer('path', true) } }
    for (const k of SURFACES) {
      if (k === 'path') continue
      const map = surfaceTexture(k)
      this.textures.push(map)
      const mat = new MeshStandardMaterial({ map, roughness: k === 'snow' ? 0.7 : 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
      const mk = (round: boolean) => {
        const l = new Layer(inst(tileQuarter(round), mat, false), false)
        l.mesh.castShadow = false
        return l
      }
      this.surfaces.set(k, { square: mk(false), round: mk(true) })
    }
    {
      const pathMap = surfaceTexture('path')
      this.textures.push(pathMap)
      for (const l of [this.tiles.path.square, this.tiles.path.round]) (l.mesh.material as MeshStandardMaterial).map = pathMap
      ;(this.tiles.path.square.mesh.material as MeshStandardMaterial).color.set('#FFFFFF')
      ;(this.tiles.path.round.mesh.material as MeshStandardMaterial).color.set('#FFFFFF')
    }
    this.bridges = new Layer(inst(bridgeDeck(), this.modelMat ?? clay({ vertexColors: true }), false), true)
    this.stones = new Layer(inst(steppingStones(), clay({ vertexColors: true }), false), false)
    this.stones.mesh.castShadow = false
    this.roadLines = new Layer(inst(new PlaneGeometry(0.09, 0.42).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#F4F1E8', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), false), false)
    this.roadLines.mesh.castShadow = false
    this.roadLines.mesh.receiveShadow = false
    // HAJTÆNDER: a flat white triangle, tip towards +z (a 3-segment circle).
    this.roadTeeth = new Layer(inst(new CircleGeometry(0.12, 3).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), this.roadLines.mesh.material as MeshBasicMaterial, false), false)
    this.roadTeeth.mesh.castShadow = false
    this.roadTeeth.mesh.receiveShadow = false
    // The bank: drawn UNDER the water (a smaller depth offset), so only its rim past the water shows.
    const bankMat = new MeshStandardMaterial({ color: POND_BANK.color, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    const bankLayer = (round: boolean) => {
      const l = new Layer(inst(tileQuarter(round), bankMat, false), false)
      l.mesh.castShadow = false
      return l
    }
    this.bank = { square: bankLayer(false), round: bankLayer(true) }
    const ringTex = rippleTexture()
    this.textures.push(ringTex)
    this.ripples = new Layer(inst(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), premultiplied(new MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), false), false)
    this.ripples.mesh.castShadow = false
    this.ripples.mesh.receiveShadow = false
    const mats = {} as Record<MaterialKind, Layer>
    for (const k of MATERIAL_KINDS) {
      const map = materialTexture(k)
      this.textures.push(map)
      const glass = k === 'glass'
      const mat = glass
        ? new MeshStandardMaterial({ map, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.6, depthWrite: false })
        : clay({ map, roughness: k === 'metal' ? 0.45 : 0.85, metalness: k === 'metal' ? 0.35 : 0 })
      // The grass block: grass on top, soil underneath, the grass-fringed side all round (box groups are
      // [+x, −x, +y, −y, +z, −z]).
      let faces: Material | Material[] = mat
      if (k === 'grassBlock') {
        const top = document.createElement('canvas')
        top.width = top.height = 128
        paintGrassTop(top.getContext('2d')!, 128)
        const topTex = new CanvasTexture(top)
        topTex.colorSpace = SRGBColorSpace
        const soilTex = materialTexture('soilBlock')
        this.textures.push(topTex, soilTex)
        const topMat = clay({ map: topTex, roughness: 0.95 })
        const under = clay({ map: soilTex, roughness: 0.95 })
        faces = [mat, mat, topMat, under, mat, mat]
      }
      const layer = new Layer(inst(this.materialGeo, faces, false), true)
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
    const aoMat = premultiplied(new MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))
    this.contact = new Layer(inst(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), aoMat, false), false)
    this.contact.mesh.castShadow = false
    this.contact.mesh.receiveShadow = false
    const tileLayers = [this.bank.square, this.bank.round, this.tiles.water.square, this.tiles.water.round, this.tiles.path.square, this.tiles.path.round, ...[...this.surfaces.values()].flatMap((s) => [s.square, s.round]), this.bridges, this.stones, this.roadLines, this.roadTeeth, this.ripples]
    this.layers = [this.cubes, ...MATERIAL_KINDS.map((k) => mats[k]), this.windows, this.windowGlass, this.doors, ...modelLayers, this.roofs, ...tileLayers, this.contact]
    for (const l of this.layers) this.scene.add(l.mesh)

    // ----- the ghost: the piece itself, see-through — where it would land, or what the eraser would take
    this.ghost = new Mesh(this.cubeGeo, new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }))
    this.ghost.matrixAutoUpdate = false
    this.ghost.visible = false
    this.ghost.renderOrder = 2
    this.scene.add(this.ghost)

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

  /** The cells of the piece being moved (it floats, `LIFT`), and how far it has risen right now. */
  private lifted = new Set<string>()
  private liftY = 0
  private liftAnim = 0
  private lastList: { cell: Cell; block: Block }[] = []
  private ghostState: { piece: GhostPiece | null; tint: string | null; halo: boolean } = { piece: null, tint: null, halo: false }

  /**
   * The piece being moved floats (owner 2026-11-07: holding must already LOOK like dragging). A new pick-up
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
    this.setGhost(this.ghostState.piece, this.ghostState.tint, this.ghostState.halo)
  }

  /**
   * The placing POP or the turning SPIN of the piece anchored at `anchor` (PRD-04 §2b: something visible
   * happens on every tap). Bounded frames — PIECE_ANIM_MS, then it stops; the shadow is redrawn once, at the end.
   */
  animatePiece(anchor: Cell, kind: 'pop' | 'spin'): void {
    cancelAnimationFrame(this.pieceAnim)
    const t0 = performance.now()
    this.anim = { key: `${anchor.x},${anchor.y},${anchor.z}`, kind, t: 0 }
    const tick = (now: number) => {
      if (this.disposed || !this.anim) return
      const t = Math.min(1, (now - t0) / PIECE_ANIM_MS)
      this.anim.t = t
      if (t >= 1) this.anim = null
      this.writeBlocks(this.lastList, t >= 1)
      this.pieceAnim = t < 1 ? requestAnimationFrame(tick) : 0
    }
    this.pieceAnim = requestAnimationFrame(tick)
  }

  /**
   * Where a piece's shape stands: its anchor cell, turned to its facing — a hung panel at the back of its
   * cell, a roof stretched over its span, a tile flat on the ground — plus the lift and any pop/spin.
   */
  private pieceMatrix(cell: Cell, block: Block, lift = 0, anim: { kind: 'pop' | 'spin'; t: number } | null = null, out = new Matrix4()): Matrix4 {
    const s = anim?.kind === 'pop' ? popScale(anim.t) : 1
    const spin = anim?.kind === 'spin' ? -(Math.PI / 2) * Math.pow(1 - anim.t, 3) : 0
    const q = new Quaternion()
    if (block.kind === 'roof') {
      const [sx, sz] = block.span ?? [1, 1]
      const alongX = ridgeAlongX(block.facing)
      const len = (alongX ? sx : sz) + 2 * ROOF_GABLE, cross = (alongX ? sz : sx) + 2 * ROOF_EAVE
      q.setFromEuler(new Euler(0, (alongX ? 0 : Math.PI / 2) + spin, 0))
      return out.compose(new Vector3(cell.x - this.half + (sx - 1) / 2, cell.y + lift - ROOF_EAVE * s, cell.z - this.half + (sz - 1) / 2), q, new Vector3(len * s, cross * s, cross * s))
    }
    const p = this.centre(cell)
    if (pieceInfo(block.kind).shape === 'tile') return out.makeTranslation(p.x, TILE_Y, p.z)
    p.y += lift + 0.5 * (s - 1) - this.sinkAt(cell, block.kind) + (cell.y === 0 && this.bridgeCells.has(`${cell.x},${cell.z}`) ? BRIDGE_DECK : 0)
    // A vehicle drives in the middle of its lane.
    if (cell.y === 0 && isVehicle(block.kind)) {
      const ls = this.laneShift.get(`${cell.x},${cell.z}`)
      if (ls) p.add(new Vector3(ls.x, 0, ls.z))
    }
    q.setFromEuler(new Euler(0, facingAngle(block.facing) + spin, 0))
    if (block.hung) p.add(new Vector3(0, 0, PANEL_OUT).applyQuaternion(q))
    // A door or window IN the wall line stands flush with the wall's FRONT face (the side it faces): centred
    // it sat back and the brick above showed its underside — a dark line over it (owner 2026-11-28).
    else if (block.kind === 'door' || block.kind === 'window') p.add(new Vector3(0, 0, -PANEL_OUT).applyQuaternion(q))
    return out.compose(p, q, new Vector3(s, s, s))
  }

  /**
   * A floater's drawn matrix, drifted (`drift.ts`): moved, bobbing, its heading swaying (a fish's along its
   * circle), a boat rolling. `m` is the piece's resting matrix; it is changed in place.
   */
  private driftMatrix(cell: Cell, block: Block, m: Matrix4, now: number): void {
    const key = `${cell.x},${cell.y},${cell.z}`
    const swim = this.swims.get(key)
    if (swim && now < swim.t0 + swim.dur) {
      // SWIMMING over from where it was drawn: eased all the way, heading round to the way it swims (its
      // new facing) over the first half, a gentle bob.
      const u = (now - swim.t0) / swim.dur
      const e = u * u * (3 - 2 * u)
      const p = new Vector3(), q = new Quaternion(), sc = new Vector3()
      m.decompose(p, q, sc)
      const to = new Euler().setFromQuaternion(q, 'YXZ').y
      let dh = to - swim.heading
      dh = Math.atan2(Math.sin(dh), Math.cos(dh))
      const h = Math.min(1, u * 2)
      q.setFromEuler(new Euler(0, swim.heading + dh * h * h * (3 - 2 * h), 0, 'YXZ'))
      const bob = (DRIFTERS[block.kind]?.bob ?? 0) * Math.sin(now / 1000 * 2.1)
      m.compose(new Vector3(swim.x + (p.x - swim.x) * e, p.y + bob, swim.z + (p.z - swim.z) * e), q, sc)
      return
    }
    const settle = this.reduceMotion ? 0 : settleAt(now - (this.floatSince.get(key) ?? now))
    if (!settle) return
    const free = (dx: number, dz: number) => this.floatFree.has(`${cell.x + dx},${cell.z + dz}`)
    const d = driftAt(block.kind, cell.x, cell.z, now / 1000, free, settle)
    const p = new Vector3(), q = new Quaternion(), sc = new Vector3()
    m.decompose(p, q, sc)
    // The resting heading (its facing, plus a turn's spin while one plays).
    const base = new Euler().setFromQuaternion(q, 'YXZ').y
    // A circling fish heads along its circle (eased in from its facing); the others sway round their facing.
    const heading = DRIFTERS[block.kind]?.circle ? base + (d.yaw / settle - base) * settle : base + d.yaw
    q.setFromEuler(new Euler(0, heading, d.roll, 'YXZ'))
    m.compose(p.add(new Vector3(d.dx, d.dy, d.dz)), q, sc)
  }

  /** One pond frame: every floater re-drawn where its drift has got to (its instances only). */
  private driftFloaters(): void {
    const now = performance.now()
    const m = new Matrix4()
    const touched = new Set<InstancedMesh>()
    for (const f of this.floaters) {
      this.pieceMatrix(f.cell, f.block, 0, null, m)
      this.driftMatrix(f.cell, f.block, m, now)
      for (const e of f.entries) {
        e.layer.mesh.setMatrixAt(e.i, m)
        touched.add(e.layer.mesh)
      }
      if (f.ripple >= 0) {
        this.ripples.mesh.setMatrixAt(f.ripple, new Matrix4().makeScale(0.78, 1, 0.78).setPosition(m.elements[12], TILE_Y + 0.004, m.elements[14]))
        touched.add(this.ripples.mesh)
      }
    }
    for (const mesh of touched) mesh.instanceMatrix.needsUpdate = true
    this.decideSwims(now)
    // The shadows follow at 2 Hz - the drift is far too slow for that to show, and a pass a frame would not be.
    if (now - this.floatShadowAt > 500) {
      this.floatShadowAt = now
      this.renderer.shadowMap.needsUpdate = true
    }
    // An eraser/move ghost on a floater follows it.
    const g = this.ghostState
    if (g.piece && !g.halo && this.floatSince.has(`${g.piece.anchor.x},${g.piece.anchor.y},${g.piece.anchor.z}`)) this.setGhost(g.piece, g.tint, g.halo)
  }

  /**
   * ROAMING (owner 2026-11-29): after a rest a floater sets off for a free water cell next to it - mostly
   * ahead, sometimes aside, rarely back - and the caller moves its home there (`onSwim`). Never while the
   * child is acting on it (its ghost is up), never with reduced motion, never two into one cell.
   */
  private decideSwims(now: number): void {
    if (this.reduceMotion || !this.opts.onSwim || !this.roaming) return
    for (const [k, s] of this.swims) if (now > s.t0 + s.dur + 2500) this.swims.delete(k)
    const here = new Set(this.floaters.map((f) => `${f.cell.x},${f.cell.y},${f.cell.z}`))
    for (const k of this.nextSwim.keys()) if (!here.has(k)) this.nextSwim.delete(k)
    const g = this.ghostState.piece
    const ghostKey = g ? `${g.anchor.x},${g.anchor.y},${g.anchor.z}` : ''
    const taken = new Set([...this.swims.keys()])
    for (const f of this.floaters) {
      const st = DRIFTERS[f.block.kind]
      if (!st?.roams) continue
      const key = `${f.cell.x},${f.cell.y},${f.cell.z}`
      if (this.swims.has(key) && now < this.swims.get(key)!.t0 + this.swims.get(key)!.dur) continue
      const due = this.nextSwim.get(key)
      if (due === undefined) {
        this.nextSwim.set(key, this.swimSoon ? now : now + st.rest[0] + Math.random() * (st.rest[1] - st.rest[0]))
        continue
      }
      if (now < due || key === ghostKey) continue
      // Where to: free open water next door, weighted ahead 3 : aside 2 : back 1.
      const a = facingAngle(f.block.facing)
      const ahead = { x: Math.round(Math.sin(a)), z: Math.round(Math.cos(a)) }
      const options: { to: Cell; w: number }[] = []
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const to = { x: f.cell.x + dx, y: 0, z: f.cell.z + dz }
        const tk = `${to.x},0,${to.z}`
        if (!this.floatFree.has(`${to.x},${to.z}`) || taken.has(tk)) continue
        const dot = dx * ahead.x + dz * ahead.z
        options.push({ to, w: dot > 0 ? 3 : dot < 0 ? 1 : 2 })
      }
      this.nextSwim.set(key, now + st.rest[0] + Math.random() * (st.rest[1] - st.rest[0]))
      if (!options.length) continue
      let r = Math.random() * options.reduce((n, o) => n + o.w, 0)
      const pick = options.find((o) => (r -= o.w) < 0) ?? options[0]
      // Set off from exactly where it is drawn now.
      const m = this.pieceMatrix(f.cell, f.block)
      this.driftMatrix(f.cell, f.block, m, now)
      const p = new Vector3(), q = new Quaternion(), sc = new Vector3()
      m.decompose(p, q, sc)
      const tk = `${pick.to.x},0,${pick.to.z}`
      const swim = { x: p.x, z: p.z, t0: now, dur: st.swimMs, heading: new Euler().setFromQuaternion(q, 'YXZ').y }
      this.swims.set(tk, swim)
      if (!this.opts.onSwim(f.cell, pick.to)) {
        this.swims.delete(tk)
        continue
      }
      taken.add(tk)
      this.nextSwim.delete(key)
      this.nextSwim.set(tk, now + st.swimMs + st.rest[0] + Math.random() * (st.rest[1] - st.rest[0]))
    }
  }

  /** How far a piece standing in the pond sinks into it (0 off the water, and for anything but a model). */
  private sinkAt(cell: Cell, kind: BlockKind): number {
    // On the bridge a piece stands on the planks - it neither sinks nor floats (it sank 2 cm into them).
    if (cell.y !== 0 || pieceInfo(kind).shape !== 'object' || !this.water.has(`${cell.x},${cell.z}`) || this.bridgeCells.has(`${cell.x},${cell.z}`)) return 0
    return POND_SINK[kind] ?? POND_SINK_DEFAULT
  }

  /**
   * The pond's colour, painted over the build area: each water cell shaded by its distance from the shore
   * (a breadth-first count inward), blended across its corners so the deep middle has no squares.
   * Only when the water changed — a key of its cells.
   */
  private paintPond(): void {
    const key = [...this.water].sort().join(' ')
    if (key === this.pondKey) return
    this.pondKey = key
    const n = this.opts.islandSize, P = POND.ppc
    const g = this.pondCanvas.getContext('2d')
    if (!g || !this.water.size) return
    const dist = new Map<string, number>()
    const queue: [number, number][] = []
    for (const xz of this.water) {
      const [x, z] = xz.split(',').map(Number)
      const shore = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !this.water.has(`${x + dx},${z + dz}`))
      if (shore) {
        dist.set(xz, 1)
        queue.push([x, z])
      }
    }
    for (let i = 0; i < queue.length; i++) {
      const [x, z] = queue[i]
      const d = dist.get(`${x},${z}`)!
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = `${x + dx},${z + dz}`
        if (this.water.has(k) && !dist.has(k)) {
          dist.set(k, d + 1)
          queue.push([x + dx, z + dz])
        }
      }
    }
    const depth = (x: number, z: number) => dist.get(`${x},${z}`) ?? 0
    // A corner's depth: the mean of the four cells around it (land counts 0) — the shore shallows smoothly.
    const corner = (x: number, z: number) => (depth(x - 1, z - 1) + depth(x, z - 1) + depth(x - 1, z) + depth(x, z)) / 4
    const sh = new Color(POND.shallow), dp = new Color(POND.deep), c = new Color()
    const img = g.createImageData(P, P)
    for (const xz of this.water) {
      const [x, z] = xz.split(',').map(Number)
      const d00 = corner(x, z), d10 = corner(x + 1, z), d01 = corner(x, z + 1), d11 = corner(x + 1, z + 1)
      for (let j = 0; j < P; j++)
        for (let i = 0; i < P; i++) {
          const u = (i + 0.5) / P, v = (j + 0.5) / P
          const d = d00 * (1 - u) * (1 - v) + d10 * u * (1 - v) + d01 * (1 - u) * v + d11 * u * v
          const t = Math.min(1, Math.max(0, (d - 0.25) / 1.6))
          c.copy(sh).lerp(dp, t * t * (3 - 2 * t))
          const o = (j * P + i) * 4
          img.data[o] = Math.round(c.r * 255)
          img.data[o + 1] = Math.round(c.g * 255)
          img.data[o + 2] = Math.round(c.b * 255)
          img.data[o + 3] = 255
        }
      if (x >= 0 && z >= 0 && x < n && z < n) g.putImageData(img, x * P, z * P)
    }
    this.pondTex.needsUpdate = true
  }

  setBlocks(list: { cell: Cell; block: Block }[]): void {
    this.lastList = list
    this.writeBlocks(list, false)
    this.renderer.shadowMap.needsUpdate = true
    this.requestRender()
  }

  /** Every instance from the list; `shadow` re-arms the shadow pass (a change of the world, or an animation's end). */
  private writeBlocks(list: { cell: Cell; block: Block }[], shadow: boolean): void {
    const m = new Matrix4()
    const col = new Color()
    for (const l of this.layers) l.begin()
    // Where the fences are, and what a fence joins: another fence, or a wall it meets.
    const fences = new Set<string>()
    for (const { cell, block } of list) if (block.kind === 'fence') fences.add(`${cell.x},${cell.y},${cell.z}`)
    const occupied = new Map<string, BlockKind>()
    for (const { cell, block } of list) occupied.set(`${cell.x},${cell.y},${cell.z}`, block.kind)
    const tileSet = new Map<string, BlockKind>()
    // A bridge stands IN the pond: for the water's shape it is water (water shows under its deck).
    for (const { cell, block } of list) if (cell.y === -1) tileSet.set(`${cell.x},${cell.z}`, block.kind === 'bridge' ? 'water' : block.kind)
    this.bridgeCells = new Set(list.filter(({ cell, block }) => cell.y === -1 && block.kind === 'bridge').map(({ cell }) => `${cell.x},${cell.z}`))
    this.water = new Set([...tileSet].filter(([, k]) => k === 'water').map(([xz]) => xz))
    // Which way each road cell runs (its facing), for the markings.
    const roadAxis = new Map<string, 'x' | 'z'>()
    for (const { cell, block } of list) if (cell.y === -1 && block.kind === 'asphalt') roadAxis.set(`${cell.x},${cell.z}`, block.facing === 'px' || block.facing === 'nx' ? 'x' : 'z')
    // Lanes: a 3-wide road's two outer cells, each lane's middle a quarter cell in from the cell's.
    this.laneShift = new Map()
    for (const [xz, axis] of roadAxis) {
      const [x, z] = xz.split(',').map(Number)
      const lane = laneOf((q, r) => roadAxis.get(`${q},${r}`) ?? null, x, z)
      if (lane) this.laneShift.set(xz, axis === 'x' ? { x: 0, z: lane * 0.25 } : { x: lane * 0.25, z: 0 })
    }
    // What moves by itself, and where: each water tile, and each flag's cloth near its top.
    this.livelySpheres = []
    for (const xz of this.water) {
      const [x, z] = xz.split(',').map(Number)
      this.livelySpheres.push({ x: x - this.half, y: 0, z: z - this.half, r: 0.75 })
    }
    for (const { cell, block } of list) if (block.kind === 'flag' && !block.anchor) this.livelySpheres.push({ x: cell.x - this.half, y: cell.y + FLAG.top, z: cell.z - this.half, r: 1.3 })
    this.paintPond()
    // Floaters: where each may reach - open water, not under a bridge, with nothing standing in it.
    const now = performance.now()
    const wasFloating = this.floatSince
    this.floatSince = new Map()
    this.floaters = []
    this.floatFree = new Set([...this.water].filter((xz) => {
      const [fx, fz] = xz.split(',')
      return !this.bridgeCells.has(xz) && !occupied.has(`${fx},0,${fz}`)
    }))
    for (const { cell, block } of list) {
      if (block.anchor) continue // a multi-cell piece is drawn once, from its anchor
      const key = `${cell.x},${cell.y},${cell.z}`
      const lift = this.lifted.has(key) ? this.liftY : 0
      const anim = this.anim && this.anim.key === key ? this.anim : null
      this.pieceMatrix(cell, block, lift, anim, m)
      const floating = !lift && isDrifter(block.kind) && this.sinkAt(cell, block.kind) > 0
      if (floating) {
        const swim = this.swims.get(key)
        this.floatSince.set(key, swim ? swim.t0 + swim.dur : (wasFloating.get(key) ?? now))
        this.driftMatrix(cell, block, m, now)
      }
      const info = pieceInfo(block.kind)
      const parts = block.kind === 'roof' || info.w * info.h > 1 ? blockCells(cell, block) : null
      // A box on the ground gets its contact shadow; a model gets one sized to its foot wherever it stands
      // (the ground, a path, a block's top) - not in the pond, where a ripple ring takes its place.
      if (cell.y === 0 && (block.kind === 'cube' || isMaterial(block.kind))) {
        const q = this.centre(cell)
        // 1 cm up as well as the depth offset: WebKit drew it UNDER the grass with the offset alone.
        this.contact.add(cell, new Matrix4().makeTranslation(q.x, 0.012, q.z))
      } else if (CONTACT_SCALE[block.kind] && !this.sinkAt(cell, block.kind) && !lift) {
        const q = this.centre(cell)
        const k = CONTACT_SCALE[block.kind]! * (anim?.kind === 'pop' ? popScale(anim.t) : 1)
        this.contact.add(cell, new Matrix4().makeScale(k, 1, k).setPosition(q.x, cell.y + 0.012, q.z))
      }
      const kind = block.kind
      if (cell.y === -1) {
        const p = this.centre(cell)
        if (kind === 'stones') {
          // Stepping stones on the bare ground, each tile turned a little differently.
          this.stones.add(cell, new Matrix4().makeRotationY(((cell.x * 7 + cell.z * 13) % 4) * (Math.PI / 2)).setPosition(p.x, 0, p.z))
          continue
        }
        if (kind === 'bridge') this.bridges.add(cell, new Matrix4().makeRotationY(facingAngle(block.facing)).setPosition(p.x, 0, p.z))
        // Four quarters: a quarter is ROUNDED where neither neighbour at its corner is the same surface —
        // neighbouring tiles melt into one pond / lawn / path (PRD-04 §4.5); built surfaces stay square.
        const look: BlockKind = kind === 'bridge' ? 'water' : kind
        for (const [sx, sz] of [[1, -1], [-1, -1], [-1, 1], [1, 1]]) {
          const round = ROUNDED.has(look) && tileSet.get(`${cell.x + sx},${cell.z}`) !== look && tileSet.get(`${cell.x},${cell.z + sz}`) !== look
          const pair = look === 'water' || look === 'path' ? this.tiles[look] : this.surfaces.get(look as Surface)
          if (!pair) continue
          const q = new Matrix4().makeRotationY(quarterAngle(sx, sz)).setPosition(p.x, TILE_Y, p.z)
          ;(round ? pair.round : pair.square).add(cell, q)
          // The bank: the same quarter a little larger, under the water - its rim is the shore.
          if (look === 'water') (round ? this.bank.round : this.bank.square).add(cell, q.clone().multiply(new Matrix4().makeScale(POND_BANK.scale, 1, POND_BANK.scale)).setPosition(p.x, TILE_Y - 0.002, p.z))
        }
        // Asphalt reads as a ROAD at any width (`roadMarks`, owner KZR8Y): a dashed centre line, and from two
        // cells wide a solid white edge line each side - a 3-wide road has a lane on each outer cell.
        if (kind === 'asphalt') {
          const marks = roadMarks((x, z) => roadAxis.get(`${x},${z}`) ?? null, cell.x, cell.z)
          // At a corner's end the edge lines stop AT the end line (no nub past it).
          const endAt = marks.find((m) => m.end)?.end ?? 0
          for (const mk of marks) {
            if (mk.teeth) {
              // Two teeth across the cell, at its end towards the main road, tips pointing back at the
              // driver who gives way.
              const along = mk.teeth * 0.36
              const tip = mk.alongX ? (mk.teeth > 0 ? -Math.PI / 2 : Math.PI / 2) : mk.teeth > 0 ? Math.PI : 0
              for (const o of [-0.22, 0.22]) {
                if (mk.half && Math.sign(o) !== mk.half) continue
                const tx = p.x + (mk.alongX ? along : o), tz = p.z + (mk.alongX ? o : along)
                this.roadTeeth.add(cell, new Matrix4().makeRotationY(tip).setPosition(tx, TILE_Y + 0.003, tz))
              }
              continue
            }
            if (mk.end) {
              // The corner's outer line, across the run at its end.
              const e = mk.end * (0.5 - ROAD_EDGE_INSET)
              const shape = new Matrix4().makeRotationY(mk.alongX ? 0 : Math.PI / 2).multiply(new Matrix4().makeScale(0.6, 1, 1 / 0.42))
              this.roadLines.add(cell, shape.setPosition(p.x + (mk.alongX ? e : 0), TILE_Y + 0.003, p.z + (mk.alongX ? 0 : e)))
              continue
            }
            const trim = mk.solid && endAt ? ROAD_EDGE_INSET : 0
            const shape = new Matrix4().makeRotationY(mk.alongX ? Math.PI / 2 : 0).multiply(new Matrix4().makeScale(mk.solid ? 0.6 : 1, 1, mk.solid ? (1 - trim) / 0.42 : 1))
            const back = -endAt * trim / 2 + (mk.along ?? 0)
            this.roadLines.add(cell, shape.setPosition(p.x + (mk.alongX ? back : mk.across), TILE_Y + 0.003, p.z + (mk.alongX ? mk.across : back)))
          }
        }
        continue
      }
      // In the pond: a pale ring at the waterline round it.
      let ripple = -1
      if (this.sinkAt(cell, kind) > 0) {
        const q = this.centre(cell)
        // A floater's ring travels with it.
        if (floating) q.set(m.elements[12], q.y, m.elements[14])
        // A piece landing in the water sends its ring out as it pops in.
        const r = anim?.kind === 'pop' ? 0.3 + 0.75 * anim.t : 0.78
        ripple = this.ripples.add(cell, new Matrix4().makeScale(r, 1, r).setPosition(q.x, TILE_Y + 0.004, q.z))
      }
      if (kind === 'flag') this.flagCloth.add(cell, m, undefined, parts)
      const model = this.models.get(kind)
      if (model) {
        const entries = [{ layer: model.fixed, i: model.fixed.add(cell, m, undefined, parts) }]
        if (model.tinted) entries.push({ layer: model.tinted, i: model.tinted.add(cell, m, col.set(CRAYON_HEX[block.color]), parts) })
        if (floating) this.floaters.push({ cell, block, entries: entries.filter((e) => e.i >= 0), ripple })
        continue
      }
      switch (kind) {
        case 'cube':
          this.cubes.add(cell, m, col.set(CRAYON_HEX[block.color]))
          break
        case 'window':
          this.windows.add(cell, m, undefined, parts)
          this.windowGlass.add(cell, m, undefined, parts)
          break
        case 'door':
          this.doors.add(cell, m, undefined, parts)
          break
        case 'roof':
          this.roofs.add(cell, m, col.set(CRAYON_HEX[block.color]), parts)
          break
        case 'fence': {
          // A post here; a half rail towards each neighbour fence (or a box wall it meets) — a real corner
          // where two lines meet. On its own (or only touching walls on one side) it keeps its facing's line.
          this.fencePosts.add(cell, m)
          const joins = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).filter(([dx, dz]) => {
            const k = `${cell.x + dx},${cell.y},${cell.z + dz}`
            const n = occupied.get(k)
            return fences.has(k) || (n !== undefined && pieceInfo(n).shape === 'box')
          })
          const fenceJoins = joins.filter(([dx, dz]) => fences.has(`${cell.x + dx},${cell.y},${cell.z + dz}`))
          const dirs = fenceJoins.length ? joins : (() => {
            const a = facingAngle(block.facing)
            const ax = Math.round(Math.cos(a)), az = Math.round(-Math.sin(a))
            return [[ax, az], [-ax, -az]] as const
          })()
          const base = new Matrix4().copy(m)
          for (const [dx, dz] of dirs) {
            // The half rail points +x; turn it to (dx, dz) about the post, keeping the instance's position/scale.
            const turn = new Matrix4().makeRotationY(Math.atan2(-dz, dx) - facingAngle(block.facing))
            this.fenceRails.add(cell, base.clone().multiply(turn))
          }
          break
        }
        default:
          if (isMaterial(kind)) this.materials[kind].add(cell, m)
      }
    }
    for (const l of this.layers) l.commit()
    if (shadow) this.renderer.shadowMap.needsUpdate = true
    this.requestRender()
  }

  /** The ghost's shape for a kind: the layer's own geometry, or a model's parts merged into one. */
  private ghostGeometry(kind: BlockKind): BufferGeometry {
    const hit = this.ghostGeos.get(kind)
    if (hit) return hit
    let g: BufferGeometry
    const model = this.models.get(kind)
    if (model) g = (model.tinted && mergeGeometries([model.fixed.mesh.geometry, model.tinted.mesh.geometry], false)) || model.fixed.mesh.geometry
    else if (kind === 'window') g = mergeGeometries([this.windows.mesh.geometry, this.windowGlass.mesh.geometry], false) ?? this.windows.mesh.geometry
    else if (kind === 'door') g = this.doors.mesh.geometry
    else if (kind === 'roof') g = this.roofs.mesh.geometry
    else if (kind === 'fence') return this.fenceStraight
    else if (kind === 'water' || kind === 'path') g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    else g = isMaterial(kind) ? this.materialGeo : this.cubeGeo
    this.ghostGeos.set(kind, g)
    return g
  }

  /**
   * Show the piece where it would land (or turn, or repaint), or what the eraser would take — the piece's
   * OWN shape, see-through (PRD-04 §2b) — or hide it (null). `tint` is the colour the ghost wears; a HALO
   * (a piece being moved, T59B2) is a faint, slightly larger shell, so the piece inside stays visible.
   */
  setGhost(piece: GhostPiece | null, tint: string | null, halo = false): void {
    this.ghostState = { piece, tint, halo }
    const g = this.ghost
    const mat = g.material as MeshBasicMaterial
    if (!piece || !tint) {
      if (g.visible) {
        g.visible = false
        this.requestRender()
      }
      return
    }
    const { anchor, block } = piece
    const lift = halo && this.lifted.has(`${anchor.x},${anchor.y},${anchor.z}`) ? this.liftY : 0
    const m = this.pieceMatrix(anchor, block, lift)
    if (!halo && this.floatSince.has(`${anchor.x},${anchor.y},${anchor.z}`)) this.driftMatrix(anchor, block, m, performance.now())
    if (piece.wide) {
      const c = this.centre(anchor)
      const alongX = block.facing === 'px' || block.facing === 'nx'
      m.premultiply(new Matrix4().makeTranslation(-c.x, 0, -c.z)).premultiply(new Matrix4().makeScale(alongX ? 1 : 3, 1, alongX ? 3 : 1)).premultiply(new Matrix4().makeTranslation(c.x, 0, c.z))
    }
    if (halo) {
      // Grow about the piece's middle, not its anchor's floor.
      const cells = blockCells(anchor, block)
      const c = new Vector3()
      for (const x of cells) c.add(this.centre(x))
      c.divideScalar(cells.length)
      c.y += lift
      m.premultiply(new Matrix4().makeTranslation(-c.x, -c.y, -c.z)).premultiply(new Matrix4().makeScale(1.08, 1.08, 1.08)).premultiply(new Matrix4().makeTranslation(c.x, c.y, c.z))
    }
    const geo = this.ghostGeometry(block.kind)
    const opacity = halo ? 0.3 : 0.5
    const changed = !g.visible || g.geometry !== geo || !g.matrix.equals(m) || mat.color.getHexString() !== new Color(tint).getHexString() || mat.opacity !== opacity
    g.geometry = geo
    g.matrix.copy(m)
    g.matrixWorldNeedsUpdate = true
    mat.opacity = opacity
    mat.color.set(tint)
    g.visible = true
    if (changed) this.requestRender()
  }

  /**
   * Chip pictures (PRD-04 §2b: the chip IS the piece): each piece rendered alone, 3/4 from the front, by
   * THIS renderer into a corner of the canvas and copied out in the same task, then the real frame drawn
   * again before the task ends — no second context, no preserved buffer. `px` is the picture's size.
   */
  thumbnails(items: { kind: BlockKind; color: string }[], px = 112): Record<string, string> {
    const out: Record<string, string> = {}
    if (this.disposed || this.lost || !items.length) return out
    const r = this.renderer
    const dpr = r.getPixelRatio()
    const size = Math.min(px, Math.floor(Math.min(this.canvas.width, this.canvas.height)))
    if (size < 16) return out
    const css = size / dpr
    const shot = document.createElement('canvas')
    shot.width = shot.height = size
    const g2 = shot.getContext('2d')
    if (!g2) return out
    const scene = new Scene()
    scene.add(new HemisphereLight(0xfffaf0, 0x9a8a76, 1.9))
    const key = new DirectionalLight(0xfff3dc, 1.6)
    key.position.set(-2, 4, 5)
    scene.add(key)
    const cam = new PerspectiveCamera(28, 1, 0.1, 100)
    const pendingShadow = r.shadowMap.needsUpdate
    r.shadowMap.needsUpdate = false
    const clear = new Color()
    r.getClearColor(clear)
    const clearAlpha = r.getClearAlpha()
    // White: the chips and the tabs are white, so the picture has no square of its own.
    r.setClearColor('#FFFFFF', 1)
    r.setScissorTest(true)
    const made: Material[] = []
    try {
      for (const it of items) {
        const group: Mesh[] = []
        const tint = new Color(CRAYON_HEX[it.color as keyof typeof CRAYON_HEX] ?? it.color)
        const model = this.models.get(it.kind)
        if (model) {
          group.push(new Mesh(model.fixed.mesh.geometry, this.modelMat))
          if (it.kind === 'flag') group.push(new Mesh(this.flagCloth.mesh.geometry, this.flagMat))
          if (model.tinted) {
            const m = this.modelMat.clone()
            m.color.copy(tint)
            made.push(m)
            group.push(new Mesh(model.tinted.mesh.geometry, m))
          }
        } else if (it.kind === 'roof') {
          // A roof alone is a wedge nobody reads as a roof (the 2026-11-07 failure), and a roof on a solid
          // house reads as "a house" (owner 2026-11-28): the roof in colour over a FAINT ghost of a house.
          const m = this.roofMat.clone()
          m.color.copy(tint)
          made.push(m)
          const roof = new Mesh(this.roofs.mesh.geometry, m)
          roof.scale.set(1 + 2 * ROOF_GABLE, 1 + 2 * ROOF_EAVE, 1 + 2 * ROOF_EAVE)
          roof.position.y = 0.5 - ROOF_EAVE
          const wall = new MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.32, depthWrite: false })
          made.push(wall)
          group.push(new Mesh(this.cubeGeo, wall), roof)
        } else if (it.kind === 'fence') {
          group.push(new Mesh(this.fenceStraight, this.modelMat))
        } else continue
        for (const o of group) scene.add(o)
        // Frame the piece: its bounds, seen from 3/4 front and a little above.
        const lo = new Vector3(Infinity, Infinity, Infinity), hi = new Vector3(-Infinity, -Infinity, -Infinity)
        for (const o of group) {
          o.updateMatrixWorld()
          o.geometry.computeBoundingBox()
          const bb = o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld)
          lo.min(bb.min)
          hi.max(bb.max)
        }
        // People share ONE frame, the tallest's (owner 2026-11-28: "the icons with people should be more
        // relative") — so the man stands tall, the children reach his chest and the baby sits small.
        // Each piece is CENTRED in its chip with a margin all round (owner 2026-11-28: "center in the chip
        // … the icons don't go outside the chip"); people keep the tallest's distance, so they stay to scale.
        const mid = lo.clone().add(hi).multiplyScalar(0.5)
        const folk = pieceInfo(it.kind).tab === 'folk'
        const radius = folk ? new Vector3(0.6, 1.04, 0.6).length() / 2 : new Vector3().subVectors(hi, lo).length() / 2
        const dist = (radius / Math.sin((cam.fov * Math.PI) / 360)) * (folk ? 0.95 : 1.12)
        // Stairs from the SIDE, so the steps show in profile (owner: "stairs or roof?").
        const az = it.kind === 'stairs' ? 1.15 : 0.5, el = it.kind === 'stairs' ? 0.38 : 0.32
        cam.position.set(mid.x + dist * Math.sin(az) * Math.cos(el), mid.y + dist * Math.sin(el), mid.z + dist * Math.cos(az) * Math.cos(el))
        cam.lookAt(mid)
        r.setViewport(0, 0, css, css)
        r.setScissor(0, 0, css, css)
        r.render(scene, cam)
        g2.clearRect(0, 0, size, size)
        g2.drawImage(this.canvas, 0, this.canvas.height - size, size, size, 0, 0, size, size)
        out[`${it.kind}:${it.color}`] = shot.toDataURL('image/png')
        for (const o of group) scene.remove(o)
      }
    } catch {
      // A failed picture leaves that chip on its plain look; never the game.
    } finally {
      for (const m of made) m.dispose()
      r.setScissorTest(false)
      r.setViewport(0, 0, this.width, this.height)
      r.setClearColor(clear, clearAlpha)
      r.shadowMap.needsUpdate = pendingShadow
      // The real frame, in this same task, so the corner never shows.
      this.render()
    }
    return out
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
    // Every level slides now (owner 2026-11-29: two fingers slide the plate too, clamped to it).
    const target = { x: p.tx ?? 0, y: TARGET.y, z: p.tz ?? 0 }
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
   * Slide the ground (every level, clamped to the build area) so the point under `from` ends up under `to` (stage CSS px) — the
   * child GRABS the ground with two fingers. Clamped to the build area. Returns the new pose.
   */
  pan(from: { x: number; y: number }, to: { x: number; y: number }): Pose {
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
   * instead of guessing). `fy` 0 = the cell's floor, 1 = its top; x/z are the cell's centre. A FLOATER's
   * cell is aimed where the piece is drawn right now (a child taps the duck, not where it rests).
   */
  /**
   * Probe aid: where the piece anchored at `c` is DRAWN, its visible middle (the model's bounds through its
   * matrix right now, drift included), on the stage in CSS px - a driver taps the piece a child would see.
   */
  aimAt(c: Cell): { x: number; y: number } | null {
    const k = `${c.x},${c.y},${c.z}`
    const entry = this.lastList.find((e) => `${e.cell.x},${e.cell.y},${e.cell.z}` === k)
    const model = entry && this.models.get(entry.block.kind)
    if (!entry || !model) return null
    const m = this.pieceMatrix(entry.cell, entry.block)
    if (this.floatSince.has(k)) this.driftMatrix(entry.cell, entry.block, m, performance.now())
    const g = model.fixed.mesh.geometry
    if (!g.boundingBox) g.computeBoundingBox()
    const b = g.boundingBox!.clone().applyMatrix4(m)
    // The visible part: above the water line for a floater.
    const lo = this.sinkAt(entry.cell, entry.block.kind) ? Math.max(b.min.y, TILE_Y) : b.min.y
    // The box's corners on the stage; then the point nearest its middle that really HITS the piece (a
    // turned duck's middle can be water between its back and its head - a child taps the feathers).
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const cx of [b.min.x, b.max.x]) for (const cy of [lo, b.max.y]) for (const cz of [b.min.z, b.max.z]) {
      const v = new Vector3(cx, cy, cz).project(this.camera)
      const sx = ((v.x + 1) / 2) * this.width, sy = ((1 - v.y) / 2) * this.height
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy)
    }
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2
    const pts: { x: number; y: number }[] = []
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) pts.push({ x: x0 + ((x1 - x0) * i) / 8, y: y0 + ((y1 - y0) * j) / 8 })
    pts.sort((a, c) => (a.x - mx) ** 2 + (a.y - my) ** 2 - ((c.x - mx) ** 2 + (c.y - my) ** 2))
    for (const q of pts) {
      const t = this.pick(q.x, q.y)
      if (t?.on === 'block' && t.cell.x === c.x && t.cell.y === c.y && t.cell.z === c.z) return q
    }
    return null
  }

  /** Probe aid: how far a floater at `c` is drawn from its rest right now (cells), or null if it isn't one. */
  driftOf(c: Cell): { dx: number; dz: number; settled: boolean } | null {
    const f = this.floaters.find((q) => q.cell.x === c.x && q.cell.y === c.y && q.cell.z === c.z)
    if (!f) return null
    const rest = this.pieceMatrix(f.cell, f.block)
    const now = this.pieceMatrix(f.cell, f.block)
    const t = performance.now()
    this.driftMatrix(f.cell, f.block, now, t)
    return { dx: now.elements[12] - rest.elements[12], dz: now.elements[14] - rest.elements[14], settled: t - (this.floatSince.get(`${c.x},${c.y},${c.z}`) ?? t) > 2000 }
  }

  project(c: Cell, fy = 0): { x: number; y: number } {
    const p = this.centre(c)
    p.y += fy - 0.5
    const f = this.floaters.find((q) => q.cell.x === c.x && q.cell.y === c.y && q.cell.z === c.z)
    if (f) {
      const rest = this.pieceMatrix(f.cell, f.block)
      const now = this.pieceMatrix(f.cell, f.block)
      this.driftMatrix(f.cell, f.block, now, performance.now())
      p.x += now.elements[12] - rest.elements[12]
      p.z += now.elements[14] - rest.elements[14]
    }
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
    // Floaters have moved since the bounds were cached (three caches them on the first raycast).
    for (const f of this.floaters) for (const e of f.entries) e.layer.mesh.computeBoundingSphere()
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
        // A multi-cell piece (door, window, tree, roof …) is ONE instance over several cells: the cell is
        // the one of ITS cells nearest the hit (a hair inside the face) — a tree's crown overhangs its
        // column, so a raw rounded point can land in a neighbour.
        const parts = layer.parts[h.instanceId]
        if (parts) {
          const q = h.point.clone().addScaledVector(n, -0.02)
          const at = { x: q.x + this.half, y: q.y - 0.5, z: q.z + this.half }
          cell = parts.reduce((best, c) => ((c.x - at.x) ** 2 + (c.y - at.y) ** 2 + (c.z - at.z) ** 2 < (best.x - at.x) ** 2 + (best.y - at.y) ** 2 + (best.z - at.z) ** 2 ? c : best), parts[0])
        }
        return { on: 'block', cell, normal: { x: n.x, y: n.y, z: n.z } }
      }
      if (grounds.includes(h.object as Mesh)) {
        if (h.point.y < -0.05) return null // a side of the slab, not its top
        const cx = Math.floor(h.point.x + this.half + 0.5)
        const cz = Math.floor(h.point.z + this.half + 0.5)
        return { on: 'island', x: cx, z: cz, fx: h.point.x + this.half + 0.5 - cx, fz: h.point.z + this.half + 0.5 - cz }
      }
    }
    return null
  }

  /** Ask for ONE frame. Many asks inside one frame collapse to one draw. */
  requestRender(): void {
    // Anything the child does asks for a frame: the pond wakes up for a while (`wakeWater`).
    this.wakeWater()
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
    // The water drifts on every frame that is drawn anyway (none at rest).
    this.waterUniforms.uTime.value = (performance.now() / 1000) % 1000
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
    cancelAnimationFrame(this.pieceAnim)
    cancelAnimationFrame(this.waterAnim)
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
    // The ghost's merged / flat shapes are its own (the rest are the layers').
    for (const g of this.ghostGeos.values()) g.dispose()
    // Materials don't own their maps: the grain, the faces and the checker go explicitly.
    for (const t of this.textures) t.dispose()
    this.key.shadow.map?.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.canvas.width = 0
    this.canvas.height = 0
  }
}
