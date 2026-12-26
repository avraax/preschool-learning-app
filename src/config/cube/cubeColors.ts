/**
 * The cube's six colours, in the standard layout: white opposite yellow, green opposite blue, red
 * opposite orange. A SIDE IS ITS CENTRE — centres never move, so "den røde side" is true whatever the
 * child has done, which is why the voice says colours and never left/right.
 *
 * `Face` letters are the usual URFDLB with white up and green in front. They are for the code only;
 * no child ever sees or hears one.
 */
export type Face = 'U' | 'R' | 'F' | 'D' | 'L' | 'B'

/** Facelet order of the 54-character cube string (the order `min2phase.js` reads too). */
export const FACES: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B']

export interface CubeColor {
  /** Danish, uninflected: "hvid opad". */
  name: string
  /** Danish, definite form: "den hvide side". */
  definite: string
  hex: string
}

export const CUBE_COLORS: Readonly<Record<Face, CubeColor>> = {
  U: { name: 'hvid', definite: 'hvide', hex: '#FBFBF7' },
  R: { name: 'rød', definite: 'røde', hex: '#D3202E' },
  F: { name: 'grøn', definite: 'grønne', hex: '#1FA34A' },
  D: { name: 'gul', definite: 'gule', hex: '#FFD21F' },
  L: { name: 'orange', definite: 'orange', hex: '#FF8A1C' },
  B: { name: 'blå', definite: 'blå', hex: '#2160D3' },
}

export const OPPOSITE: Readonly<Record<Face, Face>> = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' }

/** How the cube and its arrows are painted — one look on every skin, like all game art. */
export const CUBE_LOOK = {
  body: '#15171B',
  /** A sticker nobody has read yet (own cube). */
  unknown: '#8D949E',
  /** What a sticker fades towards while a lesson is about other pieces. */
  dim: '#8A9099',
  /** All the way: a half-faded red is a brown, and reads as a seventh colour. */
  dimAmount: 1,
  arrow: '#6D28D9',
  arrowCasing: '#FFFFFF',
  arrowShade: '#1E1033',
} as const
