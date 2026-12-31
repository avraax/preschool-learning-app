// Professorterning 02, the pictures of Lær / Løs (PRD 02 D19): `node scripts/gemini-art.mjs make plans/cube/cube-02.art.mjs`.
//
// A STEP PICTURE MUST BE RIGHT TO THE STICKER, and words alone never made it so. Each one is therefore given an exact
// drawing to follow (`base`), made here from the table below; what comes back is the same cube in clay. What does not
// matter yet is GREY, as in any cube book: other colours would look like something to copy.
//
// The cube is cream on purpose: the black one is a protected look (professorterning-art-prompts.md).
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const GUIDES = 'tmp/gemini-art/cube-02-guides'
const INK = { w: '#FFFFFF', y: '#F5C518', b: '#2F6FC4', r: '#D63A34', o: '#F08020', '.': '#9A948A' }

/** Top (its rows from the back to the front), front (left side in the picture) and right, each read row by row. */
const STEPS = {
  blomst: ['.w.' + 'wyw' + '.w.', '...' + '.b.' + '...', '...' + '.r.' + '...'],
  midte: ['...' + '.y.' + '...', '...' + 'bbb' + 'bbb', '...' + 'rrr' + 'rrr'],
  gulkors: ['.y.' + 'yyy' + '.y.', '...' + 'bbb' + 'bbb', '...' + 'rrr' + 'rrr'],
  gulkanter: ['.y.' + 'yyy' + '.y.', '.b.' + 'bbb' + 'bbb', '.r.' + 'rrr' + 'rrr'],
  // The two corners in front are where they belong, and turned: blue on top, yellow and orange on the sides.
  plads: ['yyy' + 'yyy' + 'byb', 'obr' + 'bbb' + 'bbb', 'yrr' + 'rrr' + 'rrr'],
  sidste: ['yyy' + 'yyy' + 'yyy', 'bbb' + 'bbb' + 'bbb', 'rrr' + 'rrr' + 'rrr'],
  // The last step is done with white on top: with yellow there the card said "på hovedet" and showed the opposite.
  vendt: ['www' + 'www' + 'www', 'bbb' + 'bbb' + '.b.', 'ooo' + 'ooo' + '.o.'],
  // The first of the three layers as it is held in Lær, yellow up: then `midte`, then `sidste`.
  lag1: ['...' + '.y.' + '...', '...' + '.b.' + 'bbb', '...' + '.r.' + 'rrr'],
}

/**
 * White is made UNDER the cube, with yellow on top: these two are seen from below (bottom, front, right). They were drawn with white on top, beside
 * the words "i bunden", and nobody could tell where to look (owner's iPad, SU7K9, 2026-12-31).
 */
const BELOW = {
  kors: ['.w.' + 'www' + '.w.', '...' + '.b.' + '.b.', '...' + '.r.' + '.r.'],
  hjoerner: ['www' + 'www' + 'www', '...' + '.b.' + 'bbb', '...' + '.r.' + 'rrr'],
}

/** The tile: any mixed cube without green. It came back with four rows when only words said three. */
const MIXED = ['rby' + 'wyo' + 'bwr', 'bro' + 'ybw' + 'rwy', 'wyb' + 'orw' + 'ybr']

/** Seen from a corner: top, front to the left, the other side to the right. */
function guide([top, front, right], below = false) {
  const S = 130, C = Math.cos(Math.PI / 6) * S, H = S / 2, X = 512, Y = 90
  const cell = (at, colour) => {
    const p = [[0.07, 0.07], [0.93, 0.07], [0.93, 0.93], [0.07, 0.93]].map(([u, v]) => at(u, v).map((n) => n.toFixed(1)).join()).join(' ')
    return `<polygon points="${p}" fill="${INK[colour]}" stroke="${INK[colour]}" stroke-width="10" stroke-linejoin="round"/>`
  }
  const each = (side, at) => [...side].map((c, i) => cell((u, v) => at((i % 3) + u, Math.floor(i / 3) + v), c)).join('')
  const all = below
    ? each(top, (c, r) => [X + (c - r) * C, Y + 3 * S + (c + r) * H]) + each(front, (c, r) => [X + (c - 3) * C, Y + (3 - c) * H + r * S]) + each(right, (c, r) => [X + c * C, Y + c * H + r * S])
    : each(top, (c, r) => [X + (c - r) * C, Y + (c + r) * H]) + each(front, (c, r) => [X + (c - 3) * C, Y + (3 + c) * H + r * S]) + each(right, (c, r) => [X + c * C, Y + (6 - c) * H + r * S])
  const hull = [[X, Y], [X + 3 * C, Y + 3 * H], [X + 3 * C, Y + 3 * H + 3 * S], [X, Y + 6 * H + 3 * S], [X - 3 * C, Y + 3 * H + 3 * S], [X - 3 * C, Y + 3 * H]]
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><polygon points="${hull.map((p) => p.join()).join(' ')}" fill="#EBDCC0" stroke="#EBDCC0" stroke-width="34" stroke-linejoin="round"/>${all}</svg>`
}

mkdirSync(join(ROOT, GUIDES), { recursive: true })
for (const [id, sides] of Object.entries({ ...STEPS, ...BELOW, tile: MIXED })) await sharp(Buffer.from(guide(sides, id in BELOW))).png().toFile(join(ROOT, GUIDES, `${id}.png`))

const CLAY = 'The toy is a chunky puzzle cube of soft matte clay with very rounded corners. Its body is warm CREAM. Every visible side has exactly 3 rows of 3 soft raised clay squares.'
const step = (id, words) => [id, {
  base: `${GUIDES}/${id}.png`,
  prompt: `${CLAY} Draw exactly this cube, seen from the same corner, and give EVERY square exactly the colour it has in the drawing: ${words} The grey squares are plain warm grey clay, and white is bright pure WHITE, never grey. Nothing else in the picture.`,
}]

const under = (id, words) => { const [, item] = step(id, words); return [id, { ...item, look: 'a single centered subject, soft-3D claymation style, Pixar-lite, rounded matte clay, bright soft light from the front and from BELOW, so the underside is the brightest side of all and in no shadow, warm and child-safe, seen from below, no text or letters', prompt: item.prompt.replace('seen from the same corner', 'seen from the same corner FROM BELOW, as if it is lifted up in the air and we look up at its underside: the underside is the lowest part of the picture, a diamond that points down').replace('Nothing else in the picture.', "It is a solid block that comes TOWARDS us, never a hollow corner: the edge between the two sides is the nearest one. Two small friendly clay hands of a child, with short striped sleeves that end in a round soft clay edge, hold it up in the air from the left and the right at its UPPER corners; the fingers lie only on grey squares of the upper rows, and cover no blue, red or white one. Nothing else in the picture.") }] }

export default {
  out: 'art-src/cube',
  refs: ['art-src/cube/refs/cream-cube.webp', 'src/assets/rewards/hj-noegle.webp'],
  items: {
    'icon-02': {
      base: `${GUIDES}/tile.png`,
      prompt: `${CLAY} Draw exactly this cube with every square in the colour it has in the drawing: 3 rows of 3 on each side, never 4. Add only one thing: a chunky friendly PURPLE curved clay arrow that lies round the front corner of the top layer, from left to right, as if that layer is about to be turned. Easy to recognise when shown very small.`,
    },
    mangler: `${CLAY} Its squares are red, orange, yellow, blue and white, in mixed colours. Two small friendly clay hands of a child, with short striped sleeves that end in a round soft clay edge well inside the picture, and nothing more of the child, hold the cube up from below in front of a chunky clay tablet that stands upright on a little wooden stand. The tablet's screen is plain pale light blue with one simple round dark camera dot at the top of its frame. The cube is large and in front, the tablet behind it.`,
    loest: `${CLAY} The cube is solved: the whole top is yellow, the whole front is blue and the whole right side is red. It stands proudly on a low round golden clay podium. Three large rounded clay stars (yellow, orange, purple) and a few thick curly clay paper streamers are close around it, touching the podium. Festive and happy.`,
    ...Object.fromEntries([
      step('blomst', 'on the top a yellow square in the middle with four white squares round it like petals, and four grey corners; on each of the two other sides only the middle square has a colour, blue on the left side and red on the right side.'),
      // `kors` is made from this one: cube-02-kors.mjs.
      under('hjoerner', 'the whole underside is white, nine white squares; the left side has its whole lowest row and its middle square blue; the right side has its whole lowest row and its middle square red; all others are grey.'),
      step('midte', 'the top is grey with one yellow square in the middle; the left side has a grey upper row and two whole blue rows under it; the right side has a grey upper row and two whole red rows under it.'),
      step('gulkors', 'on the top five yellow squares that make a cross, and four grey corners; the left side has a grey upper row and two whole blue rows; the right side has a grey upper row and two whole red rows.'),
      step('gulkanter', 'on the top five yellow squares that make a cross, and four grey corners; the left side is blue except its two grey upper corners; the right side is red except its two grey upper corners.'),
      step('plads', 'the top is yellow except its left corner and the corner nearest to us, which are blue; the upper row of the left side is orange, blue, red and its two other rows are blue; the upper row of the right side is yellow, red, red and its two other rows are red.'),
      step('sidste', 'the whole top is yellow, the whole left side is blue, the whole right side is red.'),
      step('vendt', 'the whole top is white, nine white squares, bright pure white and never grey; the left side is blue except its two grey lower corners; the right side is orange except its two grey lower corners.'),
      step('lag1', 'the top is grey with one yellow square in the middle; the left side has a grey upper row, then a row with only its middle square blue, and a whole blue bottom row; the right side has a grey upper row, then a row with only its middle square red, and a whole red bottom row.'),
    ]),
  },
}
