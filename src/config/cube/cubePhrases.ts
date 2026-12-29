/**
 * Every line Professorterning says (cube PRD §4.2) — built here and enumerated by `allCubeLines()`, so
 * each one is prebaked. A line composed in a component is silent for a guest.
 *
 * SIDES ARE NAMED BY THEIR CENTRE COLOUR, never left/right and never by letters: a 5-year-old does not
 * reliably know left, and centres never move, so "den røde side" is always true. "op" and "ned" are said
 * of the two side faces only. The arrow carries every other direction.
 *
 * HOW IT SOUNDS was checked by playing every clip to a speech recogniser (2026-12-27), and these wordings are the
 * ones it understood. Rejected, so nobody tidies them back: "og drej den." at the end of a line is slurred to
 * "drengen"; a last "ned." is heard as "nederst"; "Hov," as "på"; "kun ét drej" as "et drej"; "hvor den var" as
 * "variabel"; "er løst" as "lyst"; "rækker" as nothing at all; "gult kors." as "kort"; "Hvid opad, rød mod dig" is a telegram and was often guessed at.
 *
 * Never grades, never counts mistakes; a wrong turn is "Hovsa". The word "Rubik" is never used (D2).
 */
import { CUBE_COLORS, FACES, OPPOSITE, type Face } from './cubeColors.ts'

export const CUBE_TITLE = 'Professorterning'

export const CUBE_PARTS = {
  laer: { title: 'Lær terningen', route: '/math/terning/laer' },
  fri: { title: 'Fri terning', route: '/math/terning/fri' },
  egen: { title: 'Min egen terning', route: '/math/terning/egen' },
} as const
export type CubePart = keyof typeof CUBE_PARTS

const side = (f: Face) => `den ${CUBE_COLORS[f].definite} side`

// ── The choice screen and Fri terning ───────────────────────────────────────────────────────────────

export const CUBE_WELCOME = 'Professorterningen. Hvad har du lyst til?'
export const LEARN_WELCOME = 'Lær terningen. Vælg et billede.'
export const FREE_WELCOME = 'Fri terning. Drej, lige som du vil.'
export const FREE_MIX_LINE = 'Nu blander vi terningen.'
export const FREE_SOLVE_LINE = 'Se, nu løser terningen sig selv.'
export const ALL_SAME_LINE = 'Nu er alle sider ens.'

// ── Turning one side ────────────────────────────────────────────────────────────────────────────────

export const turnLine = (f: Face): string => `Drej ${side(f)}.`
export const followLine = (f: Face): string => `Drej ${side(f)}. Følg pilen.`
export const twiceLine = (f: Face): string => `Drej ${side(f)} to gange.`
/** On the real cube, where the arrow lies on the part that turns: a mixed cube has no yellow side to be seen (owner, 2026-12-29). */
export const ARROW_LINE = 'Drej den vej, pilen peger.'
/** The first of the two is made. */
export const MORE_LINE = 'Drej den én gang til.'
export const upLine = (f: Face): string => `Drej ${side(f)} opad.`
export const downLine = (f: Face): string => `Drej ${side(f)} ned mod bordet.`
export const findLine = (f: Face): string => `Find ${side(f)}, og drej den rundt.`
export const holdLine = (up: Face, front: Face): string =>
  `Hold ${side(up)} opad. Den ${CUBE_COLORS[front].definite} skal vende mod dig.`

export const WRONG_WAY_LINE = 'Hovsa, den anden vej.'
export const TURN_BACK_LINE = 'Drej den tilbage. Følg pilen.'

/** One word per turn, said as the turn starts. The rhyme of Elevatoren is the first four. */
export const TURN_WORDS = { op: 'Op', hen: 'hen', ned: 'ned', hjem: 'hjem', henhen: 'hen, hen', aabn: 'Luk op', luk: 'Luk i' } as const

// ── The child's own cube ────────────────────────────────────────────────────────────────────────────

export const ALREADY_LINE = 'Alle sider er ens. Nu kan du blande din terning og vise mig den igen.'
export const OWN_SOLVED_LINE = 'Alle sider er ens. Du har løst din egen terning.'
/** Before an adult has said yes, and when the camera cannot be used. */
export const NO_CAMERA_LINE = 'Jeg skal bruge kameraet for at se din terning. Spørg en voksen.'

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

// ── The three steps of a lesson ─────────────────────────────────────────────────────────────────────

export const WATCH_LINE = 'Se først, hvordan man gør.'
export const TOGETHER_LINE = 'Nu gør vi det sammen. Følg pilen.'
export const ALONE_LINE = 'Nu prøver du selv.'

export interface LessonWords {
  title: string
  /** What we are about to do. */
  goal: string
  /** What the child sees when it is done. Describes, never grades. */
  done: string
  /** Said before the first turn of Selv, where a warning belongs. */
  warn?: string
}

export const LESSON_WORDS = {
  kend: {
    title: 'Lær den at kende',
    goal: 'Hver side har et felt i midten. Det flytter sig aldrig. Derfor er den røde side altid der, hvor midten er rød.',
    done: 'Midten blev på sin plads.',
  },
  et: { title: 'Ét drej', goal: 'Der mangler kun et enkelt drej. Så er alle sider ens.', done: ALL_SAME_LINE },
  to: { title: 'To drej', goal: 'Nu mangler der to drej.', done: ALL_SAME_LINE },
  tre: { title: 'Tre drej', goal: 'Nu mangler der tre drej.', done: ALL_SAME_LINE },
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
    CUBE_TITLE, CUBE_WELCOME, LEARN_WELCOME, FREE_WELCOME, FREE_MIX_LINE, FREE_SOLVE_LINE, ALL_SAME_LINE,
    ALREADY_LINE, OWN_SOLVED_LINE, NO_CAMERA_LINE, SCAN_LINE, PAIR_LINE, TILT_LINE, RESTART_LINE, KNOWN_LINE, ARROW_LINE, ROUND_LINE, SEE_ME_LINE, NEARER_LINE, AGAIN_LINE,
    WRONG_WAY_LINE, TURN_BACK_LINE, MORE_LINE, WATCH_LINE, TOGETHER_LINE, ALONE_LINE,
    ...Object.values(CUBE_PARTS).map((p) => p.title),
    ...Object.values(TURN_WORDS),
    ...Object.values(TRICK_LINES),
  ])
  for (const f of FACES) for (const line of [turnLine, followLine, twiceLine, upLine, downLine, findLine, wantLine, redoLine]) lines.add(line(f))
  for (const up of FACES) for (const front of FACES) if (front !== up && front !== OPPOSITE[up]) lines.add(holdLine(up, front))
  for (const w of Object.values(LESSON_WORDS) as LessonWords[]) {
    for (const text of [w.title, w.goal, w.done, w.warn]) if (text) lines.add(text)
  }
  return [...lines]
}
