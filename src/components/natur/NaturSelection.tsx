import React from 'react'
import GameSelectionLayout from '../common/GameSelectionLayout'

// The Natur og videnskab door menu (Natur PRD-01). Its title, picture, spoken name and tiles all come
// from the `natur` door in `doors.ts`, like every other door.
const NaturSelection: React.FC = () => <GameSelectionLayout categoryId="natur" />

export default NaturSelection
