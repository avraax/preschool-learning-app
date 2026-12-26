import React from 'react'
import { Button, Dialog, Typography } from '@mui/material'
import { CAMERA_CONSENT } from '../../../config/cube/cameraConsent'
import { captureExcludeProps } from '../../../services/captureExclude'
import { AUTH_Z } from '../../auth/authOverlayZ'

/** What the picture is used for, told to the adult who has just passed the gate. */
const CameraConsent: React.FC<{ open: boolean; onYes: () => void; onNo: () => void }> = ({ open, onYes, onNo }) => (
  <Dialog open={open} onClose={onNo} maxWidth="xs" fullWidth aria-label={CAMERA_CONSENT.title} sx={{ zIndex: AUTH_Z.pin }} {...captureExcludeProps}>
    <Typography component="h2" sx={{ px: 3, pt: 3, fontWeight: 700, fontSize: '1.25rem' }}>{CAMERA_CONSENT.title}</Typography>
    <Typography sx={{ px: 3, pt: 1.5, fontSize: '1.05rem' }}>{CAMERA_CONSENT.text}</Typography>
    <Button data-cube-consent="yes" variant="contained" onClick={onYes} sx={{ mx: 3, mt: 3, minHeight: 48, textTransform: 'none', fontSize: '1.05rem' }}>{CAMERA_CONSENT.yes}</Button>
    <Button data-cube-consent="no" onClick={onNo} sx={{ mx: 3, mt: 1, mb: 2.5, minHeight: 44, textTransform: 'none', fontSize: '1rem' }}>{CAMERA_CONSENT.no}</Button>
  </Dialog>
)

export default CameraConsent
