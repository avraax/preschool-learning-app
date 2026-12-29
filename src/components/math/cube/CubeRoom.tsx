import React from 'react'
import { Box } from '@mui/material'
import { CUBE_ROOM } from '../../../assets/games/cube'
import { useOccludeWorld } from '../../common/scene/worldOcclusion'

// The professor's playroom behind every screen of the game (owner, 2026-12-26: "not too boring and sterile, without
// taking attention from the game"). All the fun is at the edges; the middle is a quiet wall over the table one sits
// at. One room on every skin, like Krea's studio. Nothing in it moves, and it is never blurred.
//
// `absolute` against GameShell's isolated root, never `fixed` (PersistentWorld's note). Each orientation has
// its own picture, and only the one in use is fetched.
const CubeRoom: React.FC = () => {
  useOccludeWorld()
  return (
    <Box
      aria-hidden
      data-cube-room
      sx={{
        position: 'absolute', inset: 0, zIndex: -1, pointerEvents: 'none',
        // The wall's own colour while the picture loads.
        backgroundColor: '#E4D6C1',
        backgroundImage: `url(${CUBE_ROOM.tall})`,
        backgroundSize: 'cover',
        backgroundPosition: '50% 100%',
        '@media (orientation: landscape)': { backgroundImage: `url(${CUBE_ROOM.wide})` },
      }}
    />
  )
}

export default CubeRoom
