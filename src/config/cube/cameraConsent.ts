// Apart from the cube's spoken lines on purpose: the PIN dialog reads this, and it is in every first load.

/** For the adult, on screen only: the gate, then this, then the system's own question. */
export const CAMERA_CONSENT = {
  title: 'Brug kameraet',
  text: 'Kameraet læser farverne på terningen. Billedet bliver på enheden. Det bliver aldrig gemt og aldrig sendt.',
  yes: 'Brug kameraet',
  no: 'Ikke nu',
  /** Allowed, and still no picture: another app has it, or there is no camera. */
  failed: 'Til den voksne: Der kom ikke noget billede. Se, om et andet program bruger kameraet, og prøv igen.',
  /** Refused in the browser. */
  refused: 'Til den voksne: Kameraet er ikke tilladt. Tillad det i browseren, så går spillet selv i gang.',
  /** Refused in the iOS app: the system never asks again, so the only button leads straight to the switch. */
  refusedInApp: 'Til den voksne: Kameraet er slået fra. Tryk på Åbn indstillinger, og slå Kamera til.',
  settings: 'Åbn indstillinger',
} as const
