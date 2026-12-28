import { useState } from 'react'
import { useAuthContext } from '../../../contexts/AuthContext'
import { cameraAllowed, rememberCameraAllowed } from '../../../services/cubeSession'
import { reminders } from '../../../services/reminders'

// Before the camera is used for the first time on this device (cube PRD D11, §4.4): the adult gate, then
// one line about what the picture is used for, and only then the system's own question.

export function useCameraGate() {
  const auth = useAuthContext()
  const [asking, setAsking] = useState<(() => void) | null>(null)
  const [busy, setBusy] = useState(false)

  /** Runs `then` when the camera may be used; does nothing when the adult says no. */
  const withCamera = async (then: () => void): Promise<void> => {
    if (cameraAllowed()) { then(); return }
    if (busy) return
    setBusy(true)
    const ok = auth ? await auth.requirePin('camera', { force: true }) : true
    setBusy(false)
    if (ok) setAsking(() => then)
  }
  /** Out of the app, to the switch iOS keeps for the camera: for the adult, so the gate comes first. */
  const toSettings = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    const ok = auth ? await auth.requirePin('camera', { force: true }) : true
    setBusy(false)
    if (ok) await reminders.openSystemSettings()
  }
  return {
    withCamera,
    toSettings,
    /** The explanation is up. */
    asking: asking !== null,
    yes: () => { rememberCameraAllowed(); const then = asking; setAsking(null); then?.() },
    no: () => setAsking(null),
  }
}
