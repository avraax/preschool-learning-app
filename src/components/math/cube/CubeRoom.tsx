import React from 'react'
import { Box } from '@mui/material'
import { CUBE_NEAR, CUBE_ROOM } from '../../../assets/games/cube'
import { useOccludeWorld } from '../../common/scene/worldOcclusion'

// The professor's playroom behind every cube screen (owner, 2026-12-26: "not too boring and sterile, without
// taking attention from the game"). All the fun is at the edges; the middle is a quiet wall, and the cube
// stands on the table. One room on every skin, like Krea's studio. Nothing in it moves.
//
// `absolute` against GameShell's isolated root, never `fixed` (PersistentWorld's note). Each orientation has
// its own picture, and only the one in use is fetched.

/** `near`: behind a cube one plays with. One sits at the table and it stands on it, or it is a giant in the air. */
const CubeRoom: React.FC<{ near?: boolean }> = ({ near }) => {
  useOccludeWorld()
  const room = near ? CUBE_NEAR : CUBE_ROOM
  return (
    <Box
      aria-hidden
      data-cube-room
      sx={{
        position: 'absolute', inset: 0, zIndex: -1, pointerEvents: 'none',
        // The wall's own colour while the picture loads.
        backgroundColor: '#E4D6C1',
        backgroundImage: `url(${room.tall})`,
        backgroundSize: 'cover',
        backgroundPosition: '50% 100%',
        '@media (orientation: landscape)': { backgroundImage: `url(${room.wide})` },
      }}
    />
  )
}

export default CubeRoom
