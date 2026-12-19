// The bin's pictogram — OUR OWN drawing of the Danish waste-pictogram idea (PRD-02 E1: no official
// file is copied): a white motif on the fraction's OFFICIAL background colour (`FRACTIONS[f].hex`,
// sourced in affald.ts). No text (pre-readers; the no-text art rule) — the colour and the motif carry it.
// The motif ids are `FRACTIONS[f].motif`, and `affald.test.ts` keeps every motif out of the item pool
// (§5: no bin restates its own answer).
import React from 'react'
import { FRACTIONS, type Fraction } from '../../../config/natur/affald'

const W = '#FFFFFF'

const MOTIFS: Record<string, React.ReactNode> = {
  // madaffald — a fish skeleton
  fiskeben: (
    <g fill={W} stroke={W} strokeLinecap="round">
      <polygon points="14,50 30,36 30,64" stroke="none" />
      <line x1="28" y1="50" x2="74" y2="50" strokeWidth="6" />
      {[38, 48, 58, 68].map((x) => <line key={x} x1={x} y1="36" x2={x} y2="64" strokeWidth="5" />)}
      <polygon points="72,50 88,36 88,64" stroke="none" />
    </g>
  ),
  // papir — two sheets of paper, the front one with lines
  papirark: (
    <g>
      <rect x="32" y="16" width="42" height="56" rx="4" fill={W} opacity="0.75" />
      <rect x="24" y="26" width="42" height="58" rx="4" fill={W} />
      {[40, 50, 60, 70].map((y) => <rect key={y} x="31" y={y} width="28" height="4" rx="2" fill="currentColor" />)}
    </g>
  ),
  // plast — a plastic bottle
  plastflaske: (
    <g fill={W}>
      <rect x="42" y="12" width="16" height="8" rx="2" />
      <path d="M44 20 h12 v6 q12 6 12 18 v34 q0 8 -8 8 h-20 q-8 0 -8 -8 v-34 q0 -12 12 -18 z" />
    </g>
  ),
  // glas — a stemmed wine glass
  vinglas: (
    <g fill={W}>
      <path d="M28 16 h44 v14 a22 22 0 0 1 -44 0 z" />
      <rect x="47" y="50" width="6" height="24" />
      <rect x="32" y="74" width="36" height="8" rx="4" />
    </g>
  ),
  // metal — a cooking pot with a lid
  gryde: (
    <g fill={W}>
      <circle cx="50" cy="24" r="5" />
      <path d="M20 40 a30 12 0 0 1 60 0 z" />
      <rect x="24" y="44" width="52" height="36" rx="6" />
      <rect x="10" y="50" width="16" height="7" rx="3" />
      <rect x="74" y="50" width="16" height="7" rx="3" />
    </g>
  ),
  // restaffald — a tied rubbish bag
  affaldspose: (
    <g fill={W}>
      <path d="M32 40 Q18 86 50 86 Q82 86 68 40 Z" />
      <path d="M40 40 L50 30 L60 40 Z" />
      <path d="M50 30 L36 16 L46 26 Z" />
      <path d="M50 30 L64 16 L54 26 Z" />
    </g>
  ),
  // farligt affald — a flame
  flamme: (
    <path
      fill={W}
      d="M50 12 C64 32 78 44 72 64 C68 78 58 86 50 86 C38 86 28 77 28 62 C28 50 38 44 40 30 C47 40 51 45 53 52 C58 40 55 25 50 12 Z"
    />
  ),
}

export const AffaldPictogram: React.FC<{ fraction: Fraction }> = ({ fraction }) => {
  const f = FRACTIONS[fraction]
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ display: 'block', color: f.hex }} aria-hidden>
      <rect x="0" y="0" width="100" height="100" rx="14" fill={f.hex} />
      {MOTIFS[f.motif]}
    </svg>
  )
}

export default AffaldPictogram
