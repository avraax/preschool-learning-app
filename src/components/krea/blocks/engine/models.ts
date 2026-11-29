// Byggeklodser's clay MODELS (Krea PRD-04 §3) — trees, animals, people, fence, stairs, the roof and the
// ground-tile quarters, all built in code from a few primitives (spheres, cylinders, cones, boxes) with the
// colour baked into each vertex. No art files: the clay grain is the shared normal map.
//
// Frame: a model stands in its ANCHOR cell, centred on the origin, floor at y = −0.5, looking out along +z
// (the scene turns it to its facing). A multi-cell piece grows +x (its width) and +y (its height) from
// there, like the door. Parts that wear the picked colour (the flower's petals, the roof) are white and
// kept in their own geometry: the instance colour multiplies the vertex colour.
//
// Cheap on the A10X: low segment counts, every part of a piece merged into ONE geometry per colour role,
// so a piece is one or two instanced draws however many there are.

import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  PlaneGeometry,
  Matrix4,
  Quaternion,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { BlockKind } from '../blockKinds.ts'

type Place = { x?: number; y?: number; z?: number; sx?: number; sy?: number; sz?: number; rx?: number; ry?: number; rz?: number }

/** A primitive placed in the model's frame, its colour baked into every vertex. */
function part(geo: BufferGeometry, color: string, p: Place = {}): BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo
  g.applyMatrix4(
    new Matrix4().compose(
      new Vector3(p.x ?? 0, p.y ?? 0, p.z ?? 0),
      new Quaternion().setFromEuler(new Euler(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)),
      new Vector3(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1),
    ),
  )
  const c = new Color(color)
  const n = g.getAttribute('position').count
  const cols = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new Float32BufferAttribute(cols, 3))
  // Keep exactly what the merge needs: every part must carry the same attributes.
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k)
  return g
}

const ball = (r: number, color: string, p: Place = {}) => part(new SphereGeometry(r, 12, 8), color, p)
const tube = (r: number, h: number, color: string, p: Place = {}, rTop = r) => part(new CylinderGeometry(rTop, r, h, 10), color, p)
const cone = (r: number, h: number, color: string, p: Place = {}) => part(new ConeGeometry(r, h, 10), color, p)
const cuboid = (w: number, h: number, d: number, color: string, p: Place = {}) => part(new BoxGeometry(w, h, d), color, p)
const merge = (parts: BufferGeometry[]): BufferGeometry => {
  const g = mergeGeometries(parts, false)
  if (!g) throw new Error('model merge failed')
  for (const p of parts) p.dispose()
  return g
}

const FLOOR = -0.5
const C = {
  trunk: '#8A6548',
  leaf: '#69A84E',
  leafDeep: '#4F8C3E',
  pine: '#3F7F52',
  apple: '#D9433A',
  rock: '#9C9B94',
  rockDark: '#85847D',
  white: '#FFFFFF',
  cream: '#F4EFE6',
  black: '#2E2B28',
  pink: '#F2A7B4',
  pinkDeep: '#E58A9C',
  brown: '#9A6A44',
  brownDark: '#6E4A2F',
  grey: '#9AA0A6',
  ginger: '#E39A4E',
  yellow: '#F5CE3E',
  orange: '#EE8B2F',
  frog: '#6DBE57',
  skin: '#EFC6A0',
  skin2: '#D9A47C',
  skin3: '#F4D3B5',
  skin4: '#B97E57',
  hairDark: '#3A2A20',
  hairBlond: '#E2B85A',
  blouse: '#F3E7D3',
  dress: '#C9465B',
  shirt3: '#4FA66A',
  cardigan: '#8C7BB8',
  lilac: '#B6A3DA',
  romper: '#9CCFEA',
  hair: '#6B4A33',
  shirt: '#E5634F',
  shirt2: '#4F86C6',
  trousers: '#3E5B8C',
  trousers2: '#5B5B66',
  wood: '#C49A6C',
  glassBlue: '#9FD3EE',
  tractor: '#4C9A4A',
  lampGlow: '#FFE7A0',
  sand: '#E9D49A',
  dannebrog: '#C8102E',
  cabbage: '#A9CF7A',
  gold: '#E2B84A',
  concrete: '#B8B4AA',
  concreteDark: '#A29E94',
  steel: '#9AA3AB',
  windowFrame: '#F2EEE6',
  woodDark: '#A97E53',
  stairRiser: '#B5A893',
  stair: '#CFC4B4',
  flowerMid: '#F6C945',
  stem: '#5C9A47',
  golfBlack: '#2B2F35',
  golfGlass: '#6E8DA3',
  gteBlue: '#2A84E0',
  tyre: '#1E1E20',
  rim: '#C3C8CE',
  lightWhite: '#EEF4F8',
  tailRed: '#C8282E',
} as const

/** Four legs under a body, `h` tall from the floor. */
const legs = (dx: number, dz: number, h: number, r: number, color: string) =>
  [[-dx, -dz], [dx, -dz], [-dx, dz], [dx, dz]].map(([x, z]) => tube(r, h, color, { x, y: FLOOR + h / 2, z }))
/** Two eyes on a head at (x0, y, z) looking along +z. */
const eyes = (y: number, z: number, dx: number, r = 0.025) => [ball(r, C.black, { x: -dx, y, z }), ball(r, C.black, { x: dx, y, z })]

/** A model's geometry by colour role: `fixed` keeps its baked colours, `tinted` wears the picked colour. */
export type Model = { fixed: BufferGeometry; tinted?: BufferGeometry }

const MODELS: Partial<Record<BlockKind, () => Model>> = {
  appleTree: () => ({
    fixed: merge([
      tube(0.11, 1.3, C.trunk, { y: FLOOR + 0.65 }, 0.08),
      ball(0.7, C.leaf, { y: 1.3 }),
      ball(0.48, C.leafDeep, { x: 0.38, y: 1.05, z: 0.12 }),
      ball(0.46, C.leaf, { x: -0.36, y: 1.12, z: -0.1 }),
      ...[[0.3, 1.45, 0.55], [-0.42, 1.2, 0.45], [0.55, 1.0, 0.38], [0.05, 0.95, 0.62], [-0.2, 1.7, 0.4]].map(([x, y, z]) => ball(0.08, C.apple, { x, y, z })),
    ]),
  }),
  pine: () => ({
    fixed: merge([
      tube(0.1, 0.5, C.trunk, { y: FLOOR + 0.25 }),
      cone(0.62, 1.0, C.pine, { y: 0.45 }),
      cone(0.5, 0.85, C.pine, { y: 1.0 }),
      cone(0.36, 0.7, C.pine, { y: 1.5 }),
    ]),
  }),
  bush: () => ({
    fixed: merge([ball(0.34, C.leaf, { y: -0.2, sy: 0.85 }), ball(0.26, C.leafDeep, { x: 0.24, y: -0.25, z: 0.08 }), ball(0.27, C.leaf, { x: -0.22, y: -0.24, z: -0.06 }), ball(0.22, C.leafDeep, { y: -0.05, z: 0.12 })]),
  }),
  flower: () => ({
    fixed: merge([tube(0.03, 0.55, C.stem, { y: FLOOR + 0.275 }), ball(0.1, C.stem, { x: 0.08, y: -0.3, sx: 1.4, sy: 0.4 }), ball(0.065, C.flowerMid, { y: 0.1, z: 0.02 })]),
    tinted: merge(Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2
      return ball(0.075, C.white, { x: Math.cos(a) * 0.11, y: 0.1 + Math.sin(a) * 0.11, sz: 0.45 })
    })),
  }),
  rock: () => ({
    fixed: merge([part(new SphereGeometry(0.4, 7, 5), C.rock, { y: -0.3, sy: 0.62, sz: 0.85 }), part(new SphereGeometry(0.2, 6, 4), C.rockDark, { x: 0.3, y: -0.4, z: 0.2, sy: 0.7 })]),
  }),
  cow: () => ({
    fixed: merge([
      ...legs(0.16, 0.22, 0.3, 0.05, C.cream),
      ball(0.3, C.white, { y: -0.02, sx: 0.85, sz: 1.35 }),
      ball(0.12, C.black, { x: 0.2, y: 0.05, z: 0.08, sx: 0.6, sz: 1.2 }),
      ball(0.1, C.black, { x: -0.18, y: 0.08, z: -0.15, sx: 0.6 }),
      ball(0.17, C.white, { y: 0.14, z: 0.42 }),
      ball(0.11, C.pink, { y: 0.08, z: 0.56, sx: 1.1, sy: 0.8 }),
      cone(0.03, 0.1, C.cream, { x: -0.1, y: 0.3, z: 0.42 }),
      cone(0.03, 0.1, C.cream, { x: 0.1, y: 0.3, z: 0.42 }),
      ...eyes(0.2, 0.56, 0.07),
    ]),
  }),
  pig: () => ({
    fixed: merge([
      ...legs(0.14, 0.17, 0.22, 0.05, C.pinkDeep),
      ball(0.28, C.pink, { y: -0.12, sz: 1.25 }),
      ball(0.17, C.pink, { y: -0.02, z: 0.33 }),
      tube(0.07, 0.06, C.pinkDeep, { y: -0.04, z: 0.5, rx: Math.PI / 2 }),
      cone(0.06, 0.1, C.pinkDeep, { x: -0.1, y: 0.15, z: 0.3, rz: 0.4 }),
      cone(0.06, 0.1, C.pinkDeep, { x: 0.1, y: 0.15, z: 0.3, rz: -0.4 }),
      ...eyes(0.05, 0.48, 0.07),
    ]),
  }),
  sheep: () => ({
    fixed: merge([
      ...legs(0.13, 0.15, 0.25, 0.04, C.black),
      ...[[0, -0.05, 0, 0.26], [0.15, 0, 0.12, 0.17], [-0.15, 0, 0.12, 0.17], [0.15, 0, -0.14, 0.17], [-0.15, 0, -0.14, 0.17], [0, 0.12, 0, 0.18]].map(([x, y, z, r]) => ball(r, C.cream, { x, y, z })),
      ball(0.13, C.black, { y: 0.05, z: 0.33, sz: 1.2 }),
      ball(0.05, C.black, { x: -0.13, y: 0.08, z: 0.3, sx: 1.6 }),
      ball(0.05, C.black, { x: 0.13, y: 0.08, z: 0.3, sx: 1.6 }),
      ...eyes(0.1, 0.45, 0.06, 0.02).map((e) => e),
    ]),
  }),
  // A HORSE, not a llama (review 2026-11-28): a long low body, the neck leaning well forward, a long head
  // pointing down-forward with a darker muzzle, small ears, a mane down the neck, a full tail, hooves.
  horse: () => ({
    fixed: merge([
      ...legs(0.12, 0.27, 0.52, 0.05, C.brown),
      ...[[-0.12, -0.27], [0.12, -0.27], [-0.12, 0.27], [0.12, 0.27]].map(([x, z]) => tube(0.055, 0.07, C.brownDark, { x, y: FLOOR + 0.035, z })),
      ball(0.25, C.brown, { y: 0.2, sx: 1.0, sz: 1.75 }),
      tube(0.1, 0.48, C.brown, { y: 0.48, z: 0.36, rx: 0.75 }, 0.085),
      ball(0.11, C.brown, { y: 0.68, z: 0.56, sz: 1.9, rx: 0.55 }),
      ball(0.075, C.brownDark, { y: 0.6, z: 0.7, sz: 1.2 }),
      cuboid(0.045, 0.5, 0.07, C.brownDark, { y: 0.55, z: 0.3, rx: 0.75 }),
      tube(0.06, 0.42, C.brownDark, { y: 0.08, z: -0.5, rx: -0.35 }, 0.035),
      cone(0.03, 0.08, C.brown, { x: -0.05, y: 0.82, z: 0.48 }),
      cone(0.03, 0.08, C.brown, { x: 0.05, y: 0.82, z: 0.48 }),
      ...eyes(0.72, 0.6, 0.075, 0.02),
    ]),
  }),
  hen: () => ({
    fixed: merge([
      tube(0.015, 0.15, C.orange, { x: -0.05, y: FLOOR + 0.075 }),
      tube(0.015, 0.15, C.orange, { x: 0.05, y: FLOOR + 0.075 }),
      ball(0.18, C.white, { y: -0.2, sz: 1.2 }),
      cone(0.09, 0.15, C.white, { y: -0.12, z: -0.2, rx: -1.0 }),
      ball(0.1, C.white, { y: -0.02, z: 0.12 }),
      ball(0.04, C.apple, { y: 0.09, z: 0.12, sz: 1.4 }),
      cone(0.03, 0.07, C.yellow, { y: -0.03, z: 0.24, rx: Math.PI / 2 }),
      ...eyes(0.0, 0.2, 0.05, 0.015),
    ]),
  }),
  dog: () => ({
    fixed: merge([
      ...legs(0.1, 0.14, 0.22, 0.04, C.brown),
      ball(0.2, C.brown, { y: -0.15, sz: 1.4 }),
      ball(0.14, C.brown, { y: 0.03, z: 0.26 }),
      ball(0.07, C.cream, { y: -0.01, z: 0.38, sz: 1.2 }),
      ball(0.025, C.black, { y: 0.01, z: 0.46 }),
      ball(0.06, C.brownDark, { x: -0.12, y: 0.0, z: 0.22, sy: 1.8, sx: 0.6 }),
      ball(0.06, C.brownDark, { x: 0.12, y: 0.0, z: 0.22, sy: 1.8, sx: 0.6 }),
      tube(0.025, 0.2, C.brown, { y: -0.02, z: -0.3, rx: -0.7 }),
      ...eyes(0.08, 0.36, 0.05, 0.02),
    ]),
  }),
  cat: () => ({
    fixed: merge([
      ...legs(0.08, 0.1, 0.18, 0.03, C.ginger),
      ball(0.16, C.ginger, { y: -0.2, sz: 1.35 }),
      ball(0.12, C.ginger, { y: -0.03, z: 0.2 }),
      cone(0.04, 0.09, C.ginger, { x: -0.07, y: 0.1, z: 0.19 }),
      cone(0.04, 0.09, C.ginger, { x: 0.07, y: 0.1, z: 0.19 }),
      tube(0.02, 0.32, C.ginger, { y: -0.05, z: -0.24, rx: -0.4 }),
      ball(0.02, C.pinkDeep, { y: -0.04, z: 0.32 }),
      ...eyes(0.0, 0.3, 0.045, 0.018),
    ]),
  }),
  rabbit: () => ({
    fixed: merge([
      ball(0.18, C.grey, { y: -0.32, sz: 1.2 }),
      ball(0.11, C.grey, { y: -0.12, z: 0.13 }),
      ball(0.05, C.grey, { x: -0.04, y: 0.05, z: 0.1, sy: 3, sx: 0.8, rz: 0.15 }),
      ball(0.05, C.grey, { x: 0.04, y: 0.05, z: 0.1, sy: 3, sx: 0.8, rz: -0.15 }),
      ball(0.06, C.white, { y: -0.26, z: -0.21 }),
      ball(0.018, C.pinkDeep, { y: -0.13, z: 0.24 }),
      ...eyes(-0.09, 0.22, 0.045, 0.016),
    ]),
  }),
  duck: () => ({
    fixed: merge([
      ball(0.2, C.yellow, { y: -0.35, sy: 0.75, sz: 1.3 }),
      cone(0.08, 0.14, C.yellow, { y: -0.27, z: -0.26, rx: -1.2 }),
      ball(0.11, C.yellow, { y: -0.1, z: 0.15 }),
      ball(0.05, C.orange, { y: -0.12, z: 0.27, sy: 0.45, sz: 1.5 }),
      ...eyes(-0.06, 0.24, 0.05, 0.016),
    ]),
  }),
  frog: () => ({
    fixed: merge([
      ball(0.22, C.frog, { y: -0.38, sy: 0.6, sz: 1.05 }),
      ball(0.07, C.white, { x: -0.09, y: -0.22, z: 0.1 }),
      ball(0.07, C.white, { x: 0.09, y: -0.22, z: 0.1 }),
      ball(0.03, C.black, { x: -0.09, y: -0.21, z: 0.16 }),
      ball(0.03, C.black, { x: 0.09, y: -0.21, z: 0.16 }),
      ball(0.08, C.frog, { x: -0.2, y: -0.45, z: -0.05, sz: 1.6 }),
      ball(0.08, C.frog, { x: 0.2, y: -0.45, z: -0.05, sz: 1.6 }),
    ]),
  }),
  // ----- Owner 2026-11-28, round 2: Ting (things), the fish, the mushroom and the sunflower ----------------
  fish: () => ({
    // Half out of the water: the pond's surface is the floor, so the ground hides the lower half.
    fixed: merge([
      ball(0.13, C.orange, { y: -0.5, sx: 0.7, sz: 1.6 }),
      cone(0.09, 0.16, C.orange, { y: -0.5, z: -0.26, rx: -Math.PI / 2, sx: 0.4 }),
      cone(0.05, 0.1, C.ginger, { y: -0.39, z: -0.02, sx: 0.3 }),
      ...eyes(-0.46, 0.17, 0.06, 0.02),
    ]),
  }),
  // The KITCHEN GARDEN (PRD-05): only in soil. A carrot is its orange shoulder and a green top; a cabbage
  // a round head of leaves.
  carrot: () => ({
    fixed: merge([
      cone(0.08, 0.2, C.orange, { y: -0.52, rx: Math.PI }),
      ...[-0.5, 0, 0.5].map((rz) => cone(0.035, 0.32, C.leaf, { y: -0.27, rz, x: Math.sin(rz) * -0.06 })),
    ]),
  }),
  cabbage: () => ({
    fixed: merge([
      ball(0.17, C.cabbage, { y: -0.36, sy: 0.85 }),
      ...[0, 1, 2, 3, 4].map((i) => ball(0.13, C.leaf, { x: Math.cos(i * 1.26) * 0.13, y: -0.4, z: Math.sin(i * 1.26) * 0.13, sy: 0.55 })),
    ]),
  }),
  mushroom: () => ({
    fixed: merge([
      tube(0.07, 0.24, C.cream, { y: FLOOR + 0.12 }, 0.06),
      ball(0.19, C.apple, { y: -0.27, sy: 0.6 }),
      ...[[0.08, -0.17, 0.08], [-0.09, -0.18, 0.05], [0.02, -0.16, -0.1], [-0.04, -0.15, 0.13]].map(([x, y, z]) => ball(0.03, C.white, { x, y, z })),
    ]),
  }),
  sunflower: () => ({
    // Two cells tall; the petals wear the picked colour (yellow is the classic, any colour works).
    fixed: merge([
      tube(0.035, 1.25, C.stem, { y: FLOOR + 0.625 }),
      ball(0.12, C.stem, { x: 0.1, y: -0.05, sx: 1.4, sy: 0.35, rz: 0.4 }),
      ball(0.12, C.stem, { x: -0.1, y: 0.3, sx: 1.4, sy: 0.35, rz: -0.4 }),
      tube(0.12, 0.05, C.brownDark, { y: 0.8, z: 0.04, rx: Math.PI / 2 }),
    ]),
    tinted: merge(Array.from({ length: 11 }, (_, i) => {
      const a = (i / 11) * Math.PI * 2
      return ball(0.07, C.white, { x: Math.cos(a) * 0.18, y: 0.8 + Math.sin(a) * 0.18, z: 0.02, sz: 0.35, sx: 0.8 })
    })),
  }),
  boat: () => ({
    // A TOY sailboat (owner 2026-11-29: toy-sized is right, but it read as a flat white raft - the white deck
    // slab hid the hull). Now the hull, in the picked colour, rides HIGH so its sides show above the water;
    // a small white deck sits inset in its top, a mast, a mainsail and a little jib.
    fixed: merge([
      ball(0.26, C.cream, { y: -0.285, sx: 0.64, sy: 0.1, sz: 1.52 }),
      tube(0.02, 0.62, C.brownDark, { y: 0.02 }),
      cone(0.2, 0.48, C.white, { x: 0.09, y: 0.08, sz: 0.05 }),
      cone(0.1, 0.3, C.white, { x: -0.06, y: -0.02, z: 0.2, sz: 0.05 }),
    ]),
    tinted: merge([ball(0.3, C.white, { y: -0.4, sx: 0.7, sy: 0.48, sz: 1.6 })]),
  }),
  car: () => ({
    // Front towards +z; the body wears the picked colour.
    fixed: merge([
      ...[[-0.29, 0.26], [0.29, 0.26], [-0.29, -0.26], [0.29, -0.26]].map(([x, z]) => tube(0.12, 0.1, C.black, { x, y: -0.38, z, rz: Math.PI / 2 })),
      cuboid(0.58, 0.12, 0.46, C.glassBlue, { y: -0.08, z: -0.05 }),
      ball(0.035, C.yellow, { x: -0.2, y: -0.25, z: 0.43 }),
      ball(0.035, C.yellow, { x: 0.2, y: -0.25, z: 0.43 }),
    ]),
    tinted: merge([cuboid(0.62, 0.22, 0.86, C.white, { y: -0.26 }), cuboid(0.56, 0.06, 0.48, C.white, { y: 0.01, z: -0.05 })]),
  }),
  golf: () => ({
    // The family's own car (owner KZR8Y 2026-11-29: "en sort VW Golf 7 GTE fra 2015 … en bil som vi har"):
    // a black five-door hatchback - long bonnet, cabin to the back, a short raked tailgate - with the GTE's
    // blue: the stripe across the grille into the headlights, and the C-shaped LED lights in the bumper.
    // Silver rims, wide red tail lights, no badge. Front towards +z.
    fixed: merge([
      ...[[-0.29, 0.29], [0.29, 0.29], [-0.29, -0.28], [0.29, -0.28]].flatMap(([x, z]) => [
        tube(0.1, 0.08, C.tyre, { x, y: -0.4, z, rz: Math.PI / 2 }),
        tube(0.06, 0.085, C.rim, { x, y: -0.4, z, rz: Math.PI / 2 }),
      ]),
      // Low body to the beltline, the bonnet sloping a little to the nose.
      cuboid(0.62, 0.18, 0.92, C.golfBlack, { y: -0.34 }),
      cuboid(0.6, 0.03, 0.34, C.golfBlack, { y: -0.245, z: 0.28, rx: 0.08 }),
      // The cabin, set back: side glass, a raked windscreen, a thick C-pillar, a short raked tailgate, the roof.
      cuboid(0.54, 0.13, 0.44, C.golfGlass, { y: -0.185, z: -0.19 }),
      cuboid(0.54, 0.185, 0.02, C.golfGlass, { y: -0.185, z: 0.06, rx: -0.785 }),
      cuboid(0.545, 0.13, 0.02, C.golfBlack, { y: -0.185, z: -0.13 }),
      cuboid(0.548, 0.13, 0.1, C.golfBlack, { y: -0.185, z: -0.35 }),
      cuboid(0.54, 0.145, 0.02, C.golfGlass, { y: -0.185, z: -0.43, rx: 0.43 }),
      cuboid(0.56, 0.03, 0.42, C.golfBlack, { y: -0.11, z: -0.2 }),
      cuboid(0.05, 0.03, 0.05, C.golfBlack, { x: -0.33, y: -0.23, z: 0.07 }),
      cuboid(0.05, 0.03, 0.05, C.golfBlack, { x: 0.33, y: -0.23, z: 0.07 }),
      // The front: headlights joined by the blue grille stripe, the C lights low in the bumper.
      cuboid(0.13, 0.04, 0.012, C.lightWhite, { x: -0.21, y: -0.29, z: 0.462 }),
      cuboid(0.13, 0.04, 0.012, C.lightWhite, { x: 0.21, y: -0.29, z: 0.462 }),
      cuboid(0.3, 0.014, 0.012, C.gteBlue, { y: -0.285, z: 0.463 }),
      ...[-1, 1].flatMap((s) => [
        cuboid(0.07, 0.014, 0.012, C.lightWhite, { x: s * 0.22, y: -0.36, z: 0.462 }),
        cuboid(0.014, 0.044, 0.012, C.lightWhite, { x: s * 0.25, y: -0.378, z: 0.462 }),
        cuboid(0.07, 0.014, 0.012, C.lightWhite, { x: s * 0.22, y: -0.396, z: 0.462 }),
      ]),
      // The back: wide red tail lights.
      cuboid(0.15, 0.04, 0.012, C.tailRed, { x: -0.21, y: -0.29, z: -0.462 }),
      cuboid(0.15, 0.04, 0.012, C.tailRed, { x: 0.21, y: -0.29, z: -0.462 }),
    ]),
  }),
  tractor: () => ({
    // A classic green tractor: big wheels behind, small in front, a cab with windows, a pipe on the hood.
    fixed: merge([
      tube(0.22, 0.1, C.black, { x: -0.25, y: -0.28, z: -0.15, rz: Math.PI / 2 }),
      tube(0.22, 0.1, C.black, { x: 0.25, y: -0.28, z: -0.15, rz: Math.PI / 2 }),
      tube(0.12, 0.08, C.black, { x: -0.2, y: -0.38, z: 0.26, rz: Math.PI / 2 }),
      tube(0.12, 0.08, C.black, { x: 0.2, y: -0.38, z: 0.26, rz: Math.PI / 2 }),
      cuboid(0.3, 0.2, 0.42, C.tractor, { y: -0.24, z: 0.14 }),
      cuboid(0.4, 0.34, 0.3, C.tractor, { y: -0.1, z: -0.15 }),
      cuboid(0.42, 0.12, 0.32, C.glassBlue, { y: 0.0, z: -0.15 }),
      cuboid(0.44, 0.04, 0.34, C.white, { y: 0.1, z: -0.15 }),
      tube(0.025, 0.2, C.black, { x: 0.08, y: -0.05, z: 0.22 }),
    ]),
  }),
  bike: () => ({
    fixed: merge([
      tube(0.17, 0.03, C.black, { y: -0.33, z: 0.25, rz: Math.PI / 2 }),
      tube(0.17, 0.03, C.black, { y: -0.33, z: -0.25, rz: Math.PI / 2 }),
      tube(0.05, 0.04, C.grey, { y: -0.33, z: 0.25, rz: Math.PI / 2 }),
      tube(0.05, 0.04, C.grey, { y: -0.33, z: -0.25, rz: Math.PI / 2 }),
      tube(0.018, 0.48, C.shirt2, { y: -0.2, rx: Math.PI / 2 }),
      tube(0.018, 0.3, C.shirt2, { y: -0.25, z: -0.1, rx: 0.5 }),
      tube(0.018, 0.25, C.shirt2, { y: -0.2, z: 0.2, rx: -0.3 }),
      cuboid(0.08, 0.03, 0.14, C.black, { y: -0.05, z: -0.15 }),
      tube(0.015, 0.3, C.black, { y: -0.06, z: 0.23, rz: Math.PI / 2 }),
    ]),
  }),
  bench: () => ({
    fixed: merge([
      cuboid(0.86, 0.05, 0.26, C.wood, { y: -0.27 }),
      cuboid(0.86, 0.18, 0.04, C.wood, { y: -0.1, z: -0.12 }),
      ...[[-0.36, 0.09], [0.36, 0.09], [-0.36, -0.1], [0.36, -0.1]].map(([x, z]) => cuboid(0.04, 0.22, 0.04, C.black, { x, y: FLOOR + 0.11, z })),
    ]),
  }),
  lamp: () => ({
    // Two cells tall: a dark post and a warm lantern.
    fixed: merge([
      tube(0.08, 0.08, C.black, { y: FLOOR + 0.04 }),
      tube(0.035, 1.55, C.black, { y: FLOOR + 0.775 }),
      cuboid(0.16, 0.2, 0.16, C.black, { y: 1.13 }),
      ball(0.075, C.lampGlow, { y: 1.12 }),
      cone(0.13, 0.1, C.black, { y: 1.28 }),
    ]),
  }),
  swing: () => ({
    // TWO cells wide (local +x), two tall: an A-frame at each end, a top beam, two seats on ropes.
    fixed: merge([
      ...[-0.42, 1.42].flatMap((x) => [tube(0.035, 1.5, C.shirt2, { x, y: 0.2, z: 0.18, rx: -0.25 }), tube(0.035, 1.5, C.shirt2, { x, y: 0.2, z: -0.18, rx: 0.25 })]),
      tube(0.04, 1.9, C.shirt2, { x: 0.5, y: 0.92, rz: Math.PI / 2 }),
      ...[0.1, 0.3, 0.7, 0.9].map((x) => tube(0.01, 1.0, C.grey, { x, y: 0.42 })),
      cuboid(0.28, 0.04, 0.16, C.apple, { x: 0.2, y: -0.09 }),
      cuboid(0.28, 0.04, 0.16, C.yellow, { x: 0.8, y: -0.09 }),
    ]),
  }),
  slide: () => ({
    // TWO cells wide: a ladder and a platform at one end, the chute down to the other.
    fixed: merge([
      tube(0.03, 1.2, C.shirt2, { x: -0.32, y: 0.1, z: 0.16 }),
      tube(0.03, 1.2, C.shirt2, { x: -0.32, y: 0.1, z: -0.16 }),
      ...[-0.25, 0, 0.25, 0.5].map((y) => cuboid(0.03, 0.03, 0.32, C.shirt2, { x: -0.32, y })),
      cuboid(0.36, 0.05, 0.4, C.shirt2, { x: -0.15, y: 0.7 }),
      cuboid(1.85, 0.04, 0.36, C.yellow, { x: 0.72, y: 0.12, rz: -0.67 }),
      cuboid(1.85, 0.1, 0.03, C.yellow, { x: 0.72, y: 0.16, z: 0.18, rz: -0.67 }),
      cuboid(1.85, 0.1, 0.03, C.yellow, { x: 0.72, y: 0.16, z: -0.18, rz: -0.67 }),
    ]),
  }),
  sandbox: () => ({
    fixed: merge([
      cuboid(0.92, 0.12, 0.08, C.wood, { y: -0.44, z: 0.42 }),
      cuboid(0.92, 0.12, 0.08, C.wood, { y: -0.44, z: -0.42 }),
      cuboid(0.08, 0.12, 0.92, C.wood, { x: 0.42, y: -0.44 }),
      cuboid(0.08, 0.12, 0.92, C.wood, { x: -0.42, y: -0.44 }),
      cuboid(0.78, 0.07, 0.78, C.sand, { y: -0.46 }),
      tube(0.06, 0.1, C.apple, { x: 0.15, y: -0.37, z: 0.1 }, 0.075),
      ball(0.08, C.sand, { x: -0.15, y: -0.42, z: -0.1, sy: 0.5 }),
    ]),
  }),
  trampoline: () => ({
    fixed: merge([
      ...[0, 1, 2, 3].map((i) => tube(0.025, 0.26, C.grey, { x: Math.cos(i * Math.PI / 2 + 0.78) * 0.34, y: FLOOR + 0.13, z: Math.sin(i * Math.PI / 2 + 0.78) * 0.34 })),
      tube(0.43, 0.06, C.shirt2, { y: -0.21 }),
      tube(0.37, 0.065, C.black, { y: -0.205 }),
    ]),
  }),
  flag: () => {
    // A Danish GARDEN flagpole (owner 2026-11-28: "as high as those in Danish gardens … higher than one-story
    // buildings"): real ones are 6–10 m, most often ~8 m, against ~5–6 m to a one-storey house's ridge. A
    // door is 3 cells (~2 m), so a cell is ~0.7 m: the pole is TEN cells, a tapered white mast with a gold
    // knob. The flag is ~1/5 of the pole, in Dannebrog's own proportions — 28 high : 37 long, the white cross
    // 4/28 wide, its upright set 12/37 from the pole.
    // The cloth itself is `flagCloth()` — its own layer, so it can wave (BlockScene).
    return {
      // The FOOT, as Danish garden poles stand (owner 2026-11-28): a square concrete block in the lawn and a
      // galvanised tilt bracket ("vippebeslag") on it — two upright steel plates, bolted, holding the pole's
      // foot so it can be lowered. The pole a touch thicker, tapering to the top.
      fixed: merge([
        cuboid(0.42, 0.16, 0.42, C.concrete, { y: FLOOR + 0.08 }),
        cuboid(0.36, 0.02, 0.36, C.concreteDark, { y: FLOOR + 0.17 }),
        cuboid(0.03, 0.5, 0.2, C.steel, { x: -0.085, y: FLOOR + 0.43 }),
        cuboid(0.03, 0.5, 0.2, C.steel, { x: 0.085, y: FLOOR + 0.43 }),
        ...[0.3, 0.55].flatMap((y) => [-0.105, 0.105].map((x) => ball(0.02, C.steel, { x, y: FLOOR + y }))),
        tube(0.068, 9.05, C.white, { y: FLOOR + 0.18 + 4.525 }, 0.036),
        ball(0.085, C.gold, { y: 8.8 }),
      ]),
    }
  },
  mailbox: () => ({
    fixed: merge([
      cuboid(0.06, 0.55, 0.06, C.grey, { y: FLOOR + 0.275 }),
      cuboid(0.22, 0.24, 0.32, C.dannebrog, { y: 0.14 }),
      tube(0.11, 0.32, C.dannebrog, { y: 0.26, rx: Math.PI / 2 }),
      cuboid(0.12, 0.02, 0.01, C.black, { y: 0.18, z: 0.165 }),
    ]),
  }),
  tent: () => ({
    // A pyramid tent in the picked colour, a dark door flap at the front.
    fixed: merge([cuboid(0.2, 0.36, 0.02, C.brownDark, { y: -0.32, z: 0.24, rx: -0.5 })]),
    tinted: merge([part(new ConeGeometry(0.5, 0.8, 4), C.white, { y: -0.1, ry: Math.PI / 4 })]),
  }),
  man: () => person({ tall: 0.98, top: C.shirt2, legs: C.trousers2, skin: C.skin, hair: C.hair, style: 'short' }),
  woman: () => person({ tall: 0.93, top: C.blouse, legs: C.skin2, skin: C.skin2, hair: C.hairDark, style: 'long', dress: C.dress }),
  boy: () => person({ tall: 0.68, top: C.shirt3, legs: C.trousers, skin: C.skin4, hair: C.hairDark, style: 'short' }),
  girl: () => person({ tall: 0.65, top: C.yellow, legs: C.skin, skin: C.skin, hair: C.hairBlond, style: 'pigtails', dress: C.pinkDeep }),
  baby: () => baby(),
  grandma: () => person({ tall: 0.88, top: C.cardigan, legs: C.skin, skin: C.skin, hair: C.grey, style: 'bun', dress: C.lilac }),
  grandpa: () => person({ tall: 0.93, top: C.brown, legs: C.trousers2, skin: C.skin4, hair: C.grey, style: 'short', cane: true }),
  stairs: () => ({
    // Facing +z: the low step at the front, climbing back towards −z (onto the block behind). Each step's
    // TREAD is a lighter shade than its riser, so the steps read as steps, not three stacked slabs
    // (owner 2026-11-28: "the three layered icon — are those stairs or roof?").
    fixed: merge([
      cuboid(1, 1 / 3 - 0.04, 1, C.stairRiser, { y: FLOOR + 1 / 6 - 0.02 }),
      cuboid(1, 0.04, 1, C.stair, { y: FLOOR + 1 / 3 - 0.02 }),
      cuboid(1, 1 / 3 - 0.04, 2 / 3, C.stairRiser, { y: FLOOR + 0.5 - 0.02, z: -1 / 6 }),
      cuboid(1, 0.04, 2 / 3, C.stair, { y: FLOOR + 2 / 3 - 0.02, z: -1 / 6 }),
      cuboid(1, 1 / 3 - 0.04, 1 / 3, C.stairRiser, { y: FLOOR + 5 / 6 - 0.02, z: -1 / 3 }),
      cuboid(1, 0.04, 1 / 3, C.stair, { y: FLOOR + 1 - 0.02, z: -1 / 3 }),
    ]),
  }),
}

/**
 * The WINDOW, built in code so its glass is SEE-THROUGH like the glass box (owner 2026-11-28: "the glass in
 * windows are not transparent ... I want window glass to be transparent as well" — a painted face can't be).
 * 2 wide x 2 tall from its anchor (bottom-left from the front), its foot on the floor: a white frame, a
 * cross dividing four panes, a deeper sill; the GLASS is its own thin pane for a transparent material.
 */
export function windowParts(): { frame: BufferGeometry; glass: BufferGeometry } {
  // EXACTLY 2 x 2 (owner 2026-11-28: a 1.9 window left a slit of dark under the brick above — "the gap over
  // the window and door"); the frame is the edge, so it meets the bricks on every side.
  const W = 2, H = 2, D = 0.16, t = 0.1
  const cx = 0.5, cy = FLOOR + H / 2
  const bar = (w: number, h: number, x: number, y: number, d = D) => cuboid(w, h, d, C.windowFrame, { x, y, z: 0 })
  const frame = merge([
    bar(W, t, cx, FLOOR + H - t / 2),
    bar(W, t * 1.2, cx, FLOOR + t * 0.6, D + 0.06),
    bar(t, H, cx - W / 2 + t / 2, cy),
    bar(t, H, cx + W / 2 - t / 2, cy),
    bar(t * 0.7, H - 2 * t, cx, cy, D * 0.7),
    bar(W - 2 * t, t * 0.7, cx, cy, D * 0.7),
  ])
  const glass = merge([cuboid(W - 2 * t, H - 2 * t, 0.03, C.white, { x: cx, y: cy })])
  return { frame, glass }
}

/** The flag's cloth on its pole: Dannebrog's 28 : 37, about a fifth of the pole (see `flag`). */
export const FLAG = { L: 1.6, H: (1.6 * 28) / 37, x0: 0.05, top: 8.62 } as const
/** The cloth, finely divided along its length so the scene's shader can wave it. UVs 0..1 over the flag. */
export function flagCloth(): BufferGeometry {
  return new PlaneGeometry(FLAG.L, FLAG.H, 24, 6).translate(FLAG.x0 + FLAG.L / 2, FLAG.top - FLAG.H / 2, 0)
}

/**
 * The BRIDGE's deck over the pond (PRD-05): planks across, a low rail on each side, its foot at the water line
 * (y 0, the cell's floor). Facing +z: one walks along z, the rails stand at ±x.
 */
export function bridgeDeck(): BufferGeometry {
  const planks = Array.from({ length: 6 }, (_, i) => cuboid(1.0, 0.06, 0.15, i % 2 ? C.wood : C.woodDark, { y: 0.05, z: -0.42 + i * 0.168 }))
  const rails = [-0.46, 0.46].flatMap((x) => [
    ...[-0.4, 0, 0.4].map((z) => cuboid(0.06, 0.34, 0.06, C.woodDark, { x, y: 0.22, z })),
    cuboid(0.05, 0.05, 1.0, C.wood, { x, y: 0.38 }),
  ])
  return merge([...planks, ...rails])
}
/** Stepping stones: three flat round stones lying in a little curve on the ground. */
export function steppingStones(): BufferGeometry {
  return merge([
    part(new CylinderGeometry(0.17, 0.19, 0.05, 10), C.rock, { x: -0.22, y: 0.025, z: 0.2 }),
    part(new CylinderGeometry(0.15, 0.17, 0.05, 10), C.rockDark, { x: 0.05, y: 0.025, z: -0.05 }),
    part(new CylinderGeometry(0.16, 0.18, 0.05, 10), C.rock, { x: 0.24, y: 0.025, z: -0.3 }),
  ])
}

/**
 * The FENCE in two parts (owner 2026-11-28: "make the corner snap and turn into a real corner"): a POST at
 * the cell's centre and a HALF RAIL from the centre to the cell's +x edge. The scene puts a post in every
 * fence cell and a half rail towards every neighbour it joins — so a line is one fence, an L is a corner,
 * a + a crossing — and a fence on its own gets both halves along its facing.
 */
export function fenceParts(): { post: BufferGeometry; half: BufferGeometry; straight: BufferGeometry } {
  const post = () => cuboid(0.13, 0.68, 0.13, C.woodDark, { y: FLOOR + 0.34 })
  const half = (sign: number) => [cuboid(0.5, 0.08, 0.05, C.wood, { x: sign * 0.25, y: -0.28 }), cuboid(0.5, 0.08, 0.05, C.wood, { x: sign * 0.25, y: -0.04 })]
  return { post: merge([post()]), half: merge(half(1)), straight: merge([post(), ...half(1), ...half(-1)]) }
}

/** How a person looks: height (cells), clothes, skin, hair style. */
type Look = {
  tall: number
  top: string
  /** Trousers' colour — or, with `dress`, the legs' (tights) colour under the dress. */
  legs: string
  skin: string
  hair: string
  style: 'short' | 'long' | 'pigtails' | 'bun'
  dress?: string
  cane?: boolean
}

/**
 * A person, standing in ONE cell (owner KZR8Y 2026-11-29: people were two cells tall and dwarfed the cars;
 * an adult is now about one cell, a child two thirds) (owner 2026-11-28: "a man, a woman, a girl, a boy and a baby",
 * their own tab). One body plan, told apart the way a child tells people apart: height, a dress or
 * trousers, the hair (short, long, pigtails, a grey bun), a cane. Skin tones vary across the set.
 */
function person(o: Look): Model {
  const k = o.tall / 1.85
  const y = (v: number) => FLOOR + v * k
  const hair = (): BufferGeometry[] => {
    const cap = ball(0.205 * k, o.hair, { y: y(1.64), z: -0.03 * k, sy: 0.8 })
    if (o.style === 'long') return [cap, ball(0.19 * k, o.hair, { y: y(1.47), z: -0.08 * k, sy: 1.45, sx: 1.05 })]
    if (o.style === 'pigtails') return [cap, ball(0.075 * k, o.hair, { x: -0.21 * k, y: y(1.56), z: -0.03 * k }), ball(0.075 * k, o.hair, { x: 0.21 * k, y: y(1.56), z: -0.03 * k })]
    if (o.style === 'bun') return [cap, ball(0.1 * k, o.hair, { y: y(1.8), z: -0.1 * k })]
    return [cap]
  }
  return {
    fixed: merge([
      tube(0.07 * k, 0.75 * k, o.legs, { x: -0.09 * k, y: y(0.375) }),
      tube(0.07 * k, 0.75 * k, o.legs, { x: 0.09 * k, y: y(0.375) }),
      // Shoes, so the feet meet the ground.
      ball(0.075 * k, C.black, { x: -0.09 * k, y: y(0.03), z: 0.03 * k, sy: 0.6, sz: 1.3 }),
      ball(0.075 * k, C.black, { x: 0.09 * k, y: y(0.03), z: 0.03 * k, sy: 0.6, sz: 1.3 }),
      tube(0.2 * k, 0.65 * k, o.top, { y: y(1.05) }, 0.17 * k),
      ...(o.dress ? [tube(0.3 * k, 0.72 * k, o.dress, { y: y(0.92) }, 0.19 * k)] : []),
      // Arms hang FROM the shoulders, touching the body, the hands a little out (owner 2026-11-28: the
      // first arms stood apart from the body and leaned in — "human arms look weird").
      ball(0.075 * k, o.top, { x: -0.2 * k, y: y(1.32) }),
      ball(0.075 * k, o.top, { x: 0.2 * k, y: y(1.32) }),
      tube(0.06 * k, 0.58 * k, o.top, { x: -0.235 * k, y: y(1.05), rz: -0.12 }, 0.07 * k),
      tube(0.06 * k, 0.58 * k, o.top, { x: 0.235 * k, y: y(1.05), rz: 0.12 }, 0.07 * k),
      ball(0.06 * k, o.skin, { x: -0.27 * k, y: y(0.74) }),
      ball(0.06 * k, o.skin, { x: 0.27 * k, y: y(0.74) }),
      tube(0.07 * k, 0.1 * k, o.skin, { y: y(1.4) }),
      ball(0.2 * k, o.skin, { y: y(1.58) }),
      ...hair(),
      ...eyes(y(1.6), 0.19 * k, 0.07 * k, 0.022 * k),
      ball(0.03 * k, C.pinkDeep, { y: y(1.52), z: 0.19 * k, sx: 1.6, sy: 0.6 }),
      ...(o.cane ? [tube(0.025, 0.95 * k, C.brownDark, { x: 0.33 * k, y: y(0.47) })] : []),
    ]),
  }
}

/** A baby, SITTING (one cell): a round body in a romper, a big head, stubby legs forward, a wisp of hair. */
function baby(): Model {
  // Scaled about the floor to sit beside the one-cell grown-ups (KZR8Y).
  const g = merge([
      ball(0.19, C.romper, { y: -0.32, sy: 0.9 }),
      ball(0.08, C.romper, { x: -0.09, y: -0.43, z: 0.15, sz: 1.5 }),
      ball(0.08, C.romper, { x: 0.09, y: -0.43, z: 0.15, sz: 1.5 }),
      ball(0.06, C.skin3, { x: -0.18, y: -0.3, z: 0.08 }),
      ball(0.06, C.skin3, { x: 0.18, y: -0.3, z: 0.08 }),
      ball(0.16, C.skin3, { y: -0.04 }),
      ball(0.06, C.hair, { y: 0.1, z: -0.02, sy: 0.6 }),
      ...eyes(-0.02, 0.15, 0.055, 0.018),
      ball(0.025, C.pinkDeep, { y: -0.08, z: 0.155, sx: 1.4, sy: 0.6 }),
  ])
  const s = 0.62
  g.scale(s, s, s).translate(0, FLOOR * (1 - s), 0)
  return { fixed: g }
}

/** The model for a kind, built once per scene (null for kinds the scene draws otherwise). */
export function buildModel(kind: BlockKind): Model | null {
  return MODELS[kind]?.() ?? null
}
export const MODEL_KINDS = Object.keys(MODELS) as BlockKind[]

/**
 * The ROOF: one unit gable prism, ridge along x, eaves at y = 0, height 0.5 for a cross span of 1 — the
 * scene scales it to the roof's span (PRD-04 §4.4). White: it wears the picked colour.
 */
export function roofPrism(): BufferGeometry {
  // Two slopes + two gables (the floor is never seen).
  const p: number[] = []
  const tri = (a: number[], b: number[], c: number[]) => p.push(...a, ...b, ...c)
  const L = -0.5, R = 0.5
  const S = [0, 0, -0.5], N = [0, 0, 0.5], T = [0, 0.5, 0]
  const at = (x: number, v: number[]) => [x, v[1], v[2]]
  // South slope (−z side) and north slope (+z side).
  tri(at(L, S), at(R, T), at(R, S)); tri(at(L, S), at(L, T), at(R, T))
  tri(at(L, N), at(R, N), at(R, T)); tri(at(L, N), at(R, T), at(L, T))
  // Gables.
  tri(at(L, S), at(L, N), at(L, T))
  tri(at(R, S), at(R, T), at(R, N))
  // The UNDERSIDE (owner 2026-11-28: under the eaves one saw through the hollow roof to the sky — "a weird
  // transparent gap between the roof and the top layer").
  tri(at(L, S), at(R, S), at(R, N)); tri(at(L, S), at(R, N), at(L, N))
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(p, 3))
  // u along the ridge, v from the eave (0) up to the ridge (1) on BOTH slopes — the roof-tile rows follow v.
  const uv: number[] = []
  for (let i = 0; i < p.length; i += 3) uv.push(p[i] + 0.5, p[i + 1] * 2)
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new Float32BufferAttribute(new Array((p.length / 3) * 3).fill(1), 3))
  g.computeVertexNormals()
  return g
}

/**
 * A ground-tile QUARTER in the +x/−z quadrant of a cell, flat at y = 0, facing up: square, or rounded at
 * its outer corner (the scene turns it into each of the four quadrants — the shape is symmetric about its
 * diagonal, so a rotation covers every corner).
 */
export const TILE_QUADRANT = { x: 1, z: -1 } as const
export function tileQuarter(round: boolean): BufferGeometry {
  const s = new Shape()
  s.moveTo(0, 0)
  if (round) {
    s.lineTo(0.5, 0)
    s.absarc(0, 0, 0.5, 0, Math.PI / 2, false)
  } else {
    s.lineTo(0.5, 0)
    s.lineTo(0.5, 0.5)
    s.lineTo(0, 0.5)
  }
  s.lineTo(0, 0)
  // ShapeGeometry lies in x/y facing +z; laid down by −90° about x it faces UP, its +y going to −z.
  return new ShapeGeometry(s, 8).rotateX(-Math.PI / 2)
}
