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
import { CUBE_COLORS, FACES, type Face } from './cubeColors.ts'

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
export const OWN_WELCOME = 'Min egen terning. Vis mig, hvordan den ser ud.'
export const ALL_SAME_LINE = 'Nu er alle sider ens.'

// ── Turning one side ────────────────────────────────────────────────────────────────────────────────

export const turnLine = (f: Face): string => `Drej ${side(f)}.`
export const followLine = (f: Face): string => `Drej ${side(f)}. Følg pilen.`
export const twiceLine = (f: Face): string => `Drej ${side(f)} to gange.`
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

export const FILL_LINE = 'Vælg en farve, og tryk på felterne.'
export const FOUND_LINE = 'Nu kender jeg din terning. Vil du løse den eller lære den?'
export const NINE_LINE = 'Der skal være ni felter af hver farve.'
export const ODD_LINE = 'Kig på de felter, der blinker. Passer farverne?'
/** Every piece is real and it still cannot be solved. */
export const APART_LINE = 'Den her terning kan ikke løses. Måske har den været skilt ad. Kig på felterne en gang til.'
export const ALREADY_LINE = 'Alle sider er ens. Nu kan du blande din terning og vise mig den igen.'
export const CHECK_LINE = 'Vis mig, hvordan terningen ser ud nu.'
export const RESUME_LINE = 'Vi fortsætter, hvor vi slap.'
export const OWN_SOLVED_LINE = 'Alle sider er ens. Du har løst din egen terning.'

// The camera (cube PRD §4.3–4.5). It stands on the table and sees the side facing away from the child.
// Any side is welcome in any order; one is only asked for, by the colour in the middle, when no new one comes.
export const SCAN_LINE = 'Hold terningen op foran kameraet. Drej hele terningen langsomt rundt.'
export const wantLine = (f: Face): string => `Vis mig ${side(f)}.`
/** The lamp shines in a sticker, or a finger is in the way. */
export const TILT_LINE = 'Hold terningen lidt skråt, så lampen ikke skinner i den.'
/** This side does not fit the five others. */
export const redoLine = (f: Face): string => `Jeg fik ikke set hele ${side(f)}. Vis mig den igen.`
export const RESTART_LINE = 'Det passer ikke sammen. Vi begynder forfra.'
export const NO_CAMERA_LINE = 'Jeg kan ikke se noget. Vi trykker farverne ind i stedet.'
export const WATCHING_LINE = 'Nu kigger jeg med. Hold terningen op foran kameraet.'
/** This turn cannot be seen from in front or from behind: a corner of the cube has to come round first. */
export const ROUND_LINE = 'Drej hele terningen lidt. Følg pilen.'
export const LOST_LINE = 'Den kender jeg ikke igen. Prøv at trykke på Vis terningen igen.'
/** A nearly solved cube fits several: where two sides meet tells which. */
export const PAIR_LINE = 'Vis mig to sider på én gang.'
export const TAP_NEXT_LINE = 'Den kan jeg ikke se herfra. Tryk på Næste, når du har drejet.'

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
    OWN_WELCOME, FILL_LINE, FOUND_LINE, NINE_LINE, ODD_LINE, APART_LINE, ALREADY_LINE, CHECK_LINE, RESUME_LINE, OWN_SOLVED_LINE,
    SCAN_LINE, PAIR_LINE, TILT_LINE, RESTART_LINE, NO_CAMERA_LINE, WATCHING_LINE, ROUND_LINE, LOST_LINE, TAP_NEXT_LINE,
    WRONG_WAY_LINE, TURN_BACK_LINE, MORE_LINE, WATCH_LINE, TOGETHER_LINE, ALONE_LINE,
    ...Object.values(CUBE_PARTS).map((p) => p.title),
    ...Object.values(TURN_WORDS),
    ...Object.values(TRICK_LINES),
  ])
  for (const f of FACES) for (const line of [turnLine, followLine, twiceLine, upLine, downLine, findLine, wantLine, redoLine]) lines.add(line(f))
  // All thirty: some cubes are sold with the colours in other places.
  for (const up of FACES) for (const front of FACES) if (front !== up) lines.add(holdLine(up, front))
  for (const w of Object.values(LESSON_WORDS) as LessonWords[]) {
    for (const text of [w.title, w.goal, w.done, w.warn]) if (text) lines.add(text)
  }
  return [...lines]
}
