// Per-game soft-3D icons (theme-CONSTANT), keyed COLLISION-FREE by `<section>.<id>` — NOT the
// bare game.id, because alphabet.memory and math.memory share an id but need distinct art
// (Liveliness PRD-05 W4.1 / batch B2). Kept in its OWN module (not beside sectionIconImages) so the
// 22 game icons bundle with the section-menu chunk and stay OFF the home first-paint.
//
// Each section has ONE "memory" tile now — the board size follows the difficulty level rather than
// being two separate games (Difficulty PRD-01 W5).
import alphabetLearn from './alphabet.learn.webp'
import alphabetQuiz from './alphabet.quiz.webp'
import alphabetMemory from './alphabet.memory.webp'
import mathNumbers from './math.numbers.webp'
import mathCounting from './math.counting.webp'
import mathAddition from './math.addition.webp'
import mathSubtraction from './math.subtraction.webp'
import mathComparison from './math.comparison.webp'
import mathPatterns from './math.patterns.webp'
import mathMemory from './math.memory.webp'
import mathCube from './math.cube.webp'
import colorsLaer from './colors.laer.webp'
import colorsFarvejagt from './colors.farvejagt.webp'
import colorsFarvequiz from './colors.farvequiz.webp'
import colorsRamFarven from './colors.ram-farven.webp'
import colorsNuancer from './colors.nuancer.webp'
import englishListen from './english.listen.webp'
import englishWord from './english.word.webp'
import englishLearn from './english.learn.webp'
import ordlegRead from './ordleg.read.webp'
import ordlegSpelling from './ordleg.spelling.webp'
// Krea's tiles: the owner's renders (Krea PRD-01 batch G), keyed by `optimize-theme-art.mjs krea`.
import kreaDraw from './krea.draw.webp'
import kreaGuide from './krea.guide.webp'
import kreaColor from './krea.color.webp'
import kreaBeads from './krea.beads.webp'
// PLACEHOLDER (Krea PRD-03 W1): three flat cubes, replaced by the owner's render in W2.
import kreaBlocks from './krea.blocks.webp'
// PLACEHOLDER (Natur PRD-01 W1): the reward fox, until the owner's squirrel-in-a-stump render (W4).
import naturDyr from './natur.dyr.webp'
import naturAffald from './natur.affald.webp'
import naturAarstid from './natur.aarstid.webp'
import naturLivet from './natur.livet.webp'
import naturFlyder from './natur.flyder.webp'
import naturVaegt from './natur.vaegt.webp'

// Keyed `<section>.<id>`; GameTileIcon builds the key and falls back to emoji for any missing key.
export const gameIconImages: Record<string, string> = {
  'alphabet.learn': alphabetLearn,
  'alphabet.quiz': alphabetQuiz,
  'alphabet.memory': alphabetMemory,
  'math.numbers': mathNumbers,
  'math.counting': mathCounting,
  'math.addition': mathAddition,
  'math.subtraction': mathSubtraction,
  'math.comparison': mathComparison,
  'math.patterns': mathPatterns,
  'math.memory': mathMemory,
  'math.cube': mathCube,
  'colors.laer': colorsLaer,
  'colors.farvejagt': colorsFarvejagt,
  'colors.farvequiz': colorsFarvequiz,
  'colors.ram-farven': colorsRamFarven,
  'colors.nuancer': colorsNuancer,
  'english.listen': englishListen,
  'english.word': englishWord,
  'english.learn': englishLearn,
  'ordleg.read': ordlegRead,
  'ordleg.spelling': ordlegSpelling,
  'krea.draw': kreaDraw,
  'krea.guide': kreaGuide,
  'krea.color': kreaColor,
  'krea.beads': kreaBeads,
  'krea.blocks': kreaBlocks,
  'natur.dyr': naturDyr,
  'natur.affald': naturAffald,
  'natur.aarstid': naturAarstid,
  'natur.livet': naturLivet,
  'natur.flyder': naturFlyder,
  'natur.vaegt': naturVaegt,
}
