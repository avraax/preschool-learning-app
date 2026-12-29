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
 * "drengen"; a last "ned." is heard as "nederst" ("og ned igen." is not); three words like "hen, hen, ned" lose one; "Hov," as "på"; "kun ét drej" as "et drej"; "hvor den var" as
 * "variabel"; "er løst" as "lyst"; "rækker" as nothing at all; "gult kors." as "kort"; "Hvid opad, rød mod dig" is a telegram and was often guessed at.
 * Lær (2026-12-29): "Vend terningen, så …" is heard as "venterning"; "Vip den" as "vippe den" ("Vip terningen" is not); "bladets" as
 * "blads"; "er" and "kommer" after "hjørnet" got lost, "kommer hen over" does not; "vender rigtigt" as "vinder rigtigt"; "uden gult på"
 * loses its t; "end min." as "minimum"; "Du har løst terningen" as "lyst" ("løst hele din terning" is not).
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
  fish: 'Fisken. Op, hen, ned og hen. Op, hen, hen og ned igen.',
  carousel: 'Karrusellen. Hen, op, hjem, op. Hen, ned, hjem og ned igen.',
} as const

/** The third time round the child says the rhyme alone. */
export const TRICK_NAMES = { ...TRICK_LINES, elevator: 'Elevatoren.', door: 'Døren.', fish: 'Fisken.', carousel: 'Karrusellen.' } as const

// ── Lær: what the child is asked to find (PRD 02 §3.2) ──────────────────────────────────────────────

/** Once, the first time. */
export const LEARN_LINE = 'Her lærer du at løse din egen terning.'
/** White is not opposite yellow on it: these words are not true of it. */
export const ODD_LINE = 'Din terning har andre farver end den, jeg kan lære dig. Så løser vi den sammen.'
/** The other mode was chosen. */
export const TOGETHER_LINE = 'Vi løser den sammen. Følg pilen.'
/** What is on top, in the picture. */
export const HOLD_LINES = {
  D: 'Den gule midte skal være øverst. Vip terningen lidt frem mod skærmen.',
  U: 'Den hvide midte skal være øverst. Vip terningen lidt frem mod skærmen.',
} as const
/** `color`: the colour of the middle itself, whatever cube it is. */
export const frontLine = (color: Face): string => `Den ${CUBE_COLORS[color].definite} midte skal være forrest.`
/** A task by its kind (`learnGuide.ts`); each is only asked where it is true. */
export const QUESTIONS = {
  petal: 'Find en hvid kant. Den skal op til den gule midte.',
  cross: 'Find et hvidt blad. Drej toppen, til den anden farve møder sin egen midte.',
  corner: 'Find et hvidt hjørne øverst. Drej toppen, til hjørnet kommer hen over sin plads.',
  deepcorner: 'Et hvidt hjørne sidder forkert længere nede. Elevatoren kan hente det op.',
  edge: 'Find en kant øverst uden gul farve. Drej toppen, til farven møder sin egen midte.',
  deepedge: 'En kant sidder forkert i det midterste lag. Den skal op i toppen først.',
  yellow: 'Se på toppen. Er der en gul streg, en krog eller kun en prik?',
  match: 'Drej toppen. Hvor mange kanter passer med deres midte?',
  line: 'Drej toppen, så alle kanterne passer med deres midte.',
  placed: 'Find et hjørne, der er på sin plads. Farverne skal passe, også hvis det vender forkert.',
  unplaced: 'Ingen af hjørnerne er på deres plads endnu. Vi kører i karrusel.',
  first: 'Se på det gule hjørne forrest. Elevatoren kan dreje det på plads.',
  twist: 'Nu kommer det næste gule hjørne. Drej kun bunden.',
  bottom: 'Drej kun bunden, så alle sider bliver ens.',
} as const
export const BROKE_LINE = 'Hovsa, nu gik noget i stykker. Følg pilen tilbage.'
/** The whole cube, by the child in Lær; the second one without a single arrow. */
export const LEARNT_LINE = 'Du har løst hele din terning.'
export const ALONE_LINE = 'Du løste den helt selv.'

// ── Everything ──────────────────────────────────────────────────────────────────────────────────────

/** All that can be said before Lær or Løs is known, and in Løs: the cube is held any way there, so no turn goes "op" or "ned". */
export const solveLines = (): string[] => [
  CUBE_TITLE,
  ALREADY_LINE, OWN_SOLVED_LINE, NO_CAMERA_LINE, SCAN_LINE, PAIR_LINE, TILT_LINE, RESTART_LINE, KNOWN_LINE, ARROW_LINE, ROUND_LINE, SEE_ME_LINE, NEARER_LINE, AGAIN_LINE,
  TURN_BACK_LINE, MORE_LINE, ODD_LINE, TOGETHER_LINE,
  ...FACES.flatMap((f) => [wantLine(f), redoLine(f)]),
]

export function allCubeLines(): string[] {
  const lines = new Set<string>([
    ...solveLines(),
    ...Object.values(TURN_WORDS),
    ...Object.values(TRICK_LINES), ...Object.values(TRICK_NAMES),
    LEARN_LINE, BROKE_LINE, LEARNT_LINE, ALONE_LINE,
    ...Object.values(HOLD_LINES), ...Object.values(QUESTIONS),
  ])
  // White and yellow are top and bottom in Lær.
  for (const f of FACES) if (f !== 'U' && f !== 'D') lines.add(frontLine(f))
  for (const w of Object.values(LESSON_WORDS) as LessonWords[]) {
    for (const text of [w.title, w.goal, w.done, w.warn]) if (text) lines.add(text)
  }
  return [...lines]
}
