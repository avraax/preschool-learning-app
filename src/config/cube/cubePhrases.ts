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
 * Lær (2026-12-30): "Vend hele terningen, til den …" is heard as "terning"; "til det er lige over" loses its "er"; "og rødt på toppen" as "ryk";
 * "Elevatoren kører dem ned" as "kørte ned"; "Hvert blad" at the start as "plads"; "Fisken bytter rundt på dem, og" as "den"; "Se det gule kors
 * på toppen" as "til det"; "Vend terningen på hovedet" as "vendt"; "Luk op" and "Luk i" get the stress on "Luk" ("Luk døren op." does not).
 * "forrest" could be the far side as well as the near one, and "skal pege mod skærmen" is not to be seen by one who looks AT the screen: it is
 * "vis mig", as in the scan a moment before (2026-12-31). "Løft terningen, og kig" loses its -en ("Løft terningen op, og" does not), "Hvert blad har" its t.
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
export const TURN_WORDS = { op: 'Op', hen: 'hen', ned: 'ned', hjem: 'hjem', aabn: 'Luk døren op.', luk: 'Luk døren i.' } as const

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

/** The whole way, before the first step: what it is all for (owner, 2026-12-30: "what did I learn here and why did I do it?"). */
export const PLAN_LINE = 'Vi løser terningen lag for lag. Vi begynder med det nederste, så kommer det midterste, og til sidst det øverste.'

// ── The eight steps ─────────────────────────────────────────────────────────────────────────────────

export interface LessonWords {
  title: string
  /** What we are about to make, and what it is good for. Never only how: a child who does not know the goal just follows arrows. */
  goal: string
  /** What there is now, and what it leads to. Describes, never grades. */
  done: string
  /** Said after the goal, where a warning belongs. */
  warn?: string
  /** Instead of `done`, where that is not true of every cube. */
  fewer?: string
}

export const LESSON_WORDS = {
  blomst: {
    title: 'Blomsten',
    goal: 'Vi begynder altid med en blomst. Fire hvide blade skal sidde rundt om den gule midte. Bagefter laver vi dem om til et kors.',
    done: 'Se, en blomst med fire hvide blade. Nu kan bladene blive til et hvidt kors.',
    // Some of the white edges are home already: then there are not four petals (owner's iPad, SU7K9).
    fewer: 'Nu er alle de hvide kanter klar. Så kan vi lave et hvidt kors i bunden.',
  },
  kors: {
    title: 'Det hvide kors',
    goal: 'Nu laver vi et hvidt kors i bunden. Bladene har hver en farve på siden. Når farven passer med midten under sig, drejer vi bladet ned i bunden.',
    done: 'Løft terningen op, og kig under den. Der er det hvide kors. Det er starten på det nederste lag.',
  },
  hjoerner: {
    title: 'De hvide hjørner',
    goal: 'Nu mangler det nederste lag kun de hvide hjørner. Dem kører vi ned med elevatoren.',
    done: 'Løft terningen op, og kig under den. Bunden er helt hvid. Det nederste lag er på plads.',
  },
  midte: {
    title: 'Det midterste lag',
    goal: 'Nu kommer det midterste lag. Hver kant skal først hen til sin egen farve, og så ned på plads.',
    done: 'Nu er to lag på plads. Kun det øverste lag mangler.',
  },
  gulkors: {
    title: 'Det gule kors',
    goal: 'Nu kommer det øverste lag. Først laver vi et gult kors på toppen.',
    done: 'Nu er der et gult kors på toppen. Så skal kanterne passe med siderne.',
  },
  gulkanter: {
    title: 'De gule kanter',
    goal: 'De gule kanter skal passe med siderne. Fisken bytter rundt på kanterne, og bagefter er resten på plads igen.',
    done: 'Nu passer alle kanterne. Kun hjørnerne mangler.',
  },
  plads: {
    title: 'Hjørnerne på plads',
    goal: 'Karrusellen flytter hjørnerne hen til deres egne pladser. Det gør ikke noget, at de vender forkert.',
    done: 'Nu er hjørnerne på deres pladser. De skal bare drejes.',
  },
  sidste: {
    title: 'Den sidste drejning',
    goal: 'Nu vender vi terningen på hovedet. Elevatoren drejer de sidste hjørner, ét hjørne ad gangen.',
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

const name = (f: Face) => CUBE_COLORS[f].definite
/** The same two are always named in the same order. */
const inOrder = (a: Face, b: Face): [Face, Face] => ('RFLB'.indexOf(a) < 'RFLB'.indexOf(b) ? [a, b] : [b, a])

// ── Lær: what the child is asked to find (PRD 02 §3.2) ──────────────────────────────────────────────

/** Once, the first time. */
export const LEARN_LINE = 'Her lærer du at løse din egen terning.'
/** White is not opposite yellow on it: these words are not true of it. */
export const ODD_LINE = 'Din terning har andre farver end den, jeg kan lære dig. Så løser vi den sammen.'
/** The other mode was chosen. */
export const TOGETHER_LINE = 'Vi løser den sammen. Følg pilen.'
/** What is on top. Nothing about how it is tipped: any hand tips it as it likes, and was told off for it (2026-12-31). */
export const HOLD_LINES = {
  D: 'Vend hele terningen, så den gule midte kommer øverst.',
  U: 'Vend hele terningen, så den hvide midte kommer øverst.',
} as const
/** `color`: the colour of the middle itself, whatever cube it is. As the sides were asked for in the scan: held out to the screen, and there it is seen. */
export const frontLine = (color: Face, up: 'U' | 'D'): string => `Vis mig den ${name(color)} midte, og hold den ${name(up)} øverst.`
/** A corner goes between two middles. */
export const pairLine = (a: Face, b: Face): string => { const [x, y] = inOrder(a, b); return `Vis mig både den ${name(x)} og den ${name(y)} midte.` }
/** A task by its kind (`learnGuide.ts`); each is only asked where it is true. */
export const QUESTIONS = {
  petal: 'Find en hvid kant. Den skal op til den gule midte.',
  // Heard as something else: "det hvide vender nedad" as "venner nede", "Drej den samme side" as "drengen".
  // Pointed at, with its side in front. What is said has to be there to be seen: the white of an edge can be under the cube, and a place can be taken.
  petalhere: 'Her er en hvid kant. Den skal op til den gule midte.',
  petalroom: 'Her er en hvid kant. Drej først toppen, så der bliver plads til den.',
  petalunder: 'Kig under terningen. Der sidder en hvid kant. Den skal op til den gule midte.',
  petaldown: 'Her i bunden sidder en hvid kant. Det hvide er på undersiden. Drej to gange, så kommer det op til den gule midte.',
  petaldownroom: 'Her i bunden sidder en hvid kant. Det hvide er på undersiden. Drej først toppen, så der bliver plads til den.',
  petalmore: 'Den hvide kant er på vej op. Drej samme side én gang til.',
  cross: 'Drej toppen, til et hvidt blad er hos sin egen farve.',
  corner: 'Find et hvidt hjørne øverst. Drej toppen, til hjørnet kommer hen over sin plads.',
  overcorner: 'Et hvidt hjørne er lige over sin plads. Nu kører elevatoren det ned på plads.',
  deepcorner: 'Et hvidt hjørne sidder forkert længere nede. Elevatoren kan hente det op.',
  deepcornerdown: 'Et hvidt hjørne sidder forkert længere nede, og det hvide er på undersiden. Elevatoren kan hente det op.',
  edge: 'Find en kant øverst uden gul farve. Drej toppen, til farven møder sin egen midte.',
  overedge: 'Nu passer kanten med midten under sig. Så skal den ned på plads.',
  deepedge: 'En kant sidder forkert i det midterste lag. Den skal op i toppen først.',
  yellow: 'Se på toppen. Er der en gul streg, en krog eller kun en prik?',
  match: 'Drej toppen, til to af de gule kanter passer med siderne.',
  matched: 'To af de gule kanter passer med siderne. Fisken bytter rundt på de andre.',
  line: 'Drej toppen, så alle kanterne passer med deres midte.',
  placed: 'Find et hjørne, der er på sin plads. Farverne skal passe, også hvis det vender forkert.',
  unplaced: 'Ingen af hjørnerne er på deres plads endnu. Vi kører i karrusel.',
  first: 'Nederst er der et gult hjørne, som vender forkert. Elevatoren drejer det, til det passer.',
  firstaside: 'Hjørnet nederst skal drejes. Det gule vender ud til siden. Elevatoren drejer det, til det passer.',
  twist: 'Nu kommer det næste gule hjørne. Drej kun bunden.',
  bottom: 'Drej kun bunden, så alle sider bliver ens.',
} as const
const neuter: Readonly<Record<Face, string>> = { U: 'hvidt', R: 'rødt', F: 'grønt', D: 'gult', L: 'orange', B: 'blåt' }
/** The same with the piece's own colours, as they are on this cube: "its own middle" said nothing to anybody. */
export const crossLine = (f: Face): string => `Find det hvide blad med ${neuter[f]} på siden. Drej toppen, så det ${name(f)} kommer hen over den ${name(f)} midte.`
/** It is there already: colour over colour, that is what is seen in front. Not "den side": he took it for another one (SU7K9). */
export const overLine = (f: Face): string => `Nu er der ${neuter[f]} lige over den ${name(f)} midte. Drej to gange, så kommer det hvide blad ned i bunden.`
export const cornerLine = (a: Face, b: Face): string => { const [x, y] = inOrder(a, b); return `Find det hvide hjørne med ${neuter[x]} og ${neuter[y]}. Drej toppen, så det kommer hen mellem den ${name(x)} og den ${name(y)} midte.` }
/** `side`: the colour on the side of the cube, that has to come over its middle; `top`: the other one. */
export const edgeLine = (side: Face, top: Face): string => `Find kanten med ${neuter[side]} og ${neuter[top]}. Drej toppen, så det ${name(side)} kommer hen over den ${name(side)} midte.`
/** The same three, pointed at with their place in front, and the piece itself is not in sight: it was to be found, and could not be (2027-01-01). */
export const crossAwayLine = (f: Face): string => `Det hvide blad med ${neuter[f]} gemmer sig på den anden side. Drej toppen, så det ${name(f)} kommer hen over den ${name(f)} midte.`
export const cornerAwayLine = (a: Face, b: Face): string => { const [x, y] = inOrder(a, b); return `Det hvide hjørne med ${neuter[x]} og ${neuter[y]} gemmer sig på den anden side. Drej toppen, så det kommer hen mellem den ${name(x)} og den ${name(y)} midte.` }
export const edgeAwayLine = (side: Face, top: Face): string => `Kanten med ${neuter[side]} og ${neuter[top]} gemmer sig på den anden side. Drej toppen, så det ${name(side)} kommer hen over den ${name(side)} midte.`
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
    LEARN_LINE, PLAN_LINE, BROKE_LINE, LEARNT_LINE, ALONE_LINE,
    ...Object.values(HOLD_LINES), ...Object.values(QUESTIONS),
  ])
  // White and yellow are top and bottom in Lær.
  for (const f of FACES) if (f !== 'U' && f !== 'D') lines.add(frontLine(f, 'D')).add(frontLine(f, 'U')).add(crossLine(f)).add(crossAwayLine(f)).add(overLine(f))
  const round = FACES.filter((f) => f !== 'U' && f !== 'D')
  for (const a of round) for (const b of round) if (a !== b) lines.add(cornerLine(a, b)).add(edgeLine(a, b)).add(pairLine(a, b)).add(cornerAwayLine(a, b)).add(edgeAwayLine(a, b))
  for (const w of Object.values(LESSON_WORDS) as LessonWords[]) {
    for (const text of [w.title, w.goal, w.done, w.warn, w.fewer]) if (text) lines.add(text)
  }
  return [...lines]
}
