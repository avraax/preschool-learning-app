/**
 * Every line Professorterning says (cube PRD §4.2) — built here and enumerated by `allCubeLines()`, so
 * each one is prebaked. A line composed in a component is silent for a guest.
 *
 * NEVER left/right and never letters: a 5-year-old does not reliably know left. A side is named by its MIDDLE ("den røde
 * midte"), which never moves; "den røde side" is not to be seen on a mixed cube. The arrow carries the direction; "op" and
 * "ned" are said only in the rhymes of Lær, where the cube is held one way.
 *
 * HOW IT SOUNDS was checked by playing every clip to a speech recogniser (2026-12-27), and these wordings are the
 * ones it understood. Rejected, so nobody tidies them back: "og drej den." at the end of a line is slurred to
 * "drengen"; a last "ned." is heard as "nederst"; "Hov," as "på"; "kun ét drej" as "et drej"; "hvor den var" as
 * "variabel"; "er løst" as "lyst"; "rækker" as nothing at all; "gult kors." as "kort"; "Hvid opad, rød mod dig" is a telegram and was often guessed at.
 *
 * Never grades, never counts mistakes; a wrong turn is "Hovsa". The word "Rubik" is never used (D2).
 */
import { CUBE_COLORS, FACES, type Face } from './cubeColors.ts'

export const CUBE_TITLE = 'Professorterning'

// ── Turning ─────────────────────────────────────────────────────────────────────────────────────────

/** The arrow lies on the part that turns: a mixed cube has no yellow side to be seen (owner, 2026-12-29). */
export const ARROW_LINE = 'Drej den vej, pilen peger.'
/** The first of the two is made. */
export const MORE_LINE = 'Drej den én gang til.'
export const TURN_BACK_LINE = 'Drej den tilbage. Følg pilen.'

/** One word per turn, said as the turn starts. The rhyme of Elevatoren is the first four. */
export const TURN_WORDS = { op: 'Op', hen: 'hen', ned: 'ned', hjem: 'hjem', aabn: 'Luk op', luk: 'Luk i' } as const

// ── The child's own cube ────────────────────────────────────────────────────────────────────────────

export const ALREADY_LINE = 'Alle sider er ens. Nu kan du blande din terning og vise mig den igen.'
export const OWN_SOLVED_LINE = 'Alle sider er ens. Du har løst din egen terning.'
/** Before an adult has said yes, and when the camera cannot be used. */
export const NO_CAMERA_LINE = 'Du skal bruge en rigtig professorterning. Spørg en voksen, om vi må bruge kameraet.'

// The camera (cube PRD §4.3–4.5) sees the side facing away from the child. Any side is welcome in any order; one is only
// asked for when no new one comes, and always as "hvor midten er gul": "den gule side" is not to be found on a mixed cube.
export const SCAN_LINE = 'Hold terningen op foran kameraet. Drej hele terningen langsomt rundt.'
const middle = (f: Face) => `siden, hvor midten er ${CUBE_COLORS[f].name}`
export const wantLine = (f: Face): string => `Vis mig ${middle(f)}.`
/** The lamp shines in a sticker, or a finger is in the way. */
export const TILT_LINE = 'Hold terningen lidt skråt, så lampen ikke skinner i den.'
/** This side does not fit the five others. */
export const redoLine = (f: Face): string => `Vis mig ${middle(f)}, én gang til.`
export const RESTART_LINE = 'Det passer ikke sammen. Vi begynder forfra.'
/** A nearly solved cube fits several: where two sides meet tells which. */
export const PAIR_LINE = 'Vis mig to sider på én gang.'
export const KNOWN_LINE = 'Nu kender jeg din terning.'
/** The turn that is next cannot be seen from here: the whole cube comes round first. Another word than for a turn: "vend", not "drej". */
export const ROUND_LINE = 'Vend hele terningen. Følg pilen.'
export const SEE_ME_LINE = 'Hold terningen op foran kameraet, så jeg kan se den.'
/** So far away that the turns cannot be seen well. */
export const NEARER_LINE = 'Hold terningen tættere på skærmen.'
/** It is not the cube it was: turned out of sight, or another one. */
export const AGAIN_LINE = 'Jeg kigger på terningen igen. Drej hele terningen langsomt rundt.'

// ── The eight steps ─────────────────────────────────────────────────────────────────────────────────

export interface LessonWords {
  title: string
  /** What we are about to do. */
  goal: string
  /** What the child sees when it is done. Describes, never grades. */
  done: string
  /** Said after the goal, where a warning belongs. */
  warn?: string
}

export const LESSON_WORDS = {
  blomst: {
    title: 'Blomsten',
    goal: 'Vi laver en blomst. Rundt om den gule midte skal der være fire hvide blade.',
    done: 'Se, en blomst med fire hvide blade.',
  },
  kors: {
    title: 'Det hvide kors',
    goal: 'Hvert hvidt blad skal hen til sin egen farve. Så drejer vi den side to gange.',
    done: 'Nu er det hvide kors på plads.',
  },
  hjoerner: {
    title: 'De hvide hjørner',
    goal: 'Nu skal de hvide hjørner på plads. Vi kører med elevatoren, indtil hjørnet er hjemme.',
    done: 'Nu er hele den hvide side på plads.',
  },
  midte: {
    title: 'Det midterste lag',
    goal: 'Nu kommer det midterste lag. Kanten skal først hen til sin egen farve, og så ned på plads.',
    done: 'Nu er to lag på plads.',
  },
  gulkors: {
    title: 'Det gule kors',
    goal: 'Vi laver et gult kors. Luk døren op, kør med elevatoren, og luk døren i.',
    done: 'Se det gule kors.',
  },
  gulkanter: {
    title: 'De gule kanter',
    goal: 'De gule kanter skal passe med siderne. Vi laver fisken.',
    done: 'Nu passer alle kanterne.',
  },
  plads: {
    title: 'Hjørnerne på plads',
    goal: 'Hjørnerne skal hen til deres egne pladser. Det gør ikke noget, at de vender forkert. Vi kører i karrusel.',
    done: 'Nu er hjørnerne på deres pladser.',
  },
  sidste: {
    title: 'Den sidste drejning',
    goal: 'Nu vender vi terningen på hovedet. Vi kører med elevatoren, til hjørnet vender rigtigt. Så drejer vi kun bunden.',
    done: 'Alle sider er ens. Hele terningen er løst.',
    warn: 'Det ser rodet ud nu. Bliv ved, så bliver den god igen.',
  },
} as const satisfies Record<string, LessonWords>
export type LessonId = keyof typeof LESSON_WORDS

/** A trick's name with its rhyme, said before it is done. */
export const TRICK_LINES = {
  elevator: 'Elevatoren. Op, hen, ned, hjem.',
  dropRight: 'Kanten kører væk og ned på plads.',
  dropLeft: 'Kanten kører væk og ned på plads.',
  door: 'Luk døren op. Op, hen, ned, hjem. Luk døren i.',
  fish: 'Fisken. Op, hen, ned, hen, op, hen, hen, ned.',
  carousel: 'Karrusellen. Så bytter hjørnerne plads.',
} as const

// ── Everything ──────────────────────────────────────────────────────────────────────────────────────

export function allCubeLines(): string[] {
  const lines = new Set<string>([
    CUBE_TITLE,
    ALREADY_LINE, OWN_SOLVED_LINE, NO_CAMERA_LINE, SCAN_LINE, PAIR_LINE, TILT_LINE, RESTART_LINE, KNOWN_LINE, ARROW_LINE, ROUND_LINE, SEE_ME_LINE, NEARER_LINE, AGAIN_LINE,
    TURN_BACK_LINE, MORE_LINE,
    ...Object.values(TURN_WORDS),
    ...Object.values(TRICK_LINES),
  ])
  for (const f of FACES) for (const line of [wantLine, redoLine]) lines.add(line(f))
  for (const w of Object.values(LESSON_WORDS) as LessonWords[]) {
    for (const text of [w.title, w.goal, w.done, w.warn]) if (text) lines.add(text)
  }
  return [...lines]
}
