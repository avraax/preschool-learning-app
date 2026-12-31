/** Which words of a line are colours of the cube (pure; `ColorWords.tsx` draws them). */
import type { Face } from '../../../config/cube/cubeColors.ts'

const WORDS: Readonly<Record<string, Face>> = {
  hvid: 'U', hvidt: 'U', hvide: 'U', gul: 'D', gult: 'D', gule: 'D', rød: 'R', rødt: 'R', røde: 'R',
  grøn: 'F', grønt: 'F', grønne: 'F', orange: 'L', blå: 'B', blåt: 'B',
}

export interface Part { word: string; color?: Face }

export const colorParts = (text: string): Part[] => text.split(/(\p{L}+)/u).filter(Boolean)
  .reduce<Part[]>((all, word) => {
    const color = WORDS[word.toLowerCase()], last = all[all.length - 1]
    if (color) all.push({ word, color })
    else if (last && !last.color) last.word += word
    else all.push({ word })
    return all
  }, [])
