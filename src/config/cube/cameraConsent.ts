// Apart from the cube's spoken lines on purpose: the PIN dialog reads this, and it is in every first load.

/** For the adult, on screen only: the gate, then this, then the system's own question. */
export const CAMERA_CONSENT = {
  title: 'Brug kameraet',
  text: 'Kameraet læser farverne på terningen. Billedet bliver på enheden. Det bliver aldrig gemt og aldrig sendt.',
  yes: 'Brug kameraet',
  no: 'Ikke nu',
  /** No picture came: refused once, the system never asks again, and the button alone leads nowhere. */
  failed: 'Til den voksne: Der kom ikke noget billede. Se, om kameraet er tilladt i enhedens indstillinger, og prøv igen.',
} as const
