// "Send feedback" inside Indstillinger — rendered in the DETAIL COLUMN like every other rail row.
//
// A thin wrapper since Feedback Door PRD-01: the form itself is `feedback/FeedbackForm`, shared with the
// standalone sheet the header icon opens. Here the adult has ALREADY passed the parental gate to reach
// the surface, so there is deliberately no `beforeSend` — a second gate would ask the same question twice.
//
// The row stays in the rail FOOTER rather than becoming a sixth group: it is reachable from every pane,
// it is not a settings category, and `ADULT_IA` is contractually mutually-exclusive settings groups
// (`adultSettingsIa.test.ts`).
//
// The screenshot was captured by AdultSurface at menu-open, BEFORE this pane rendered, so it shows the
// screen the adult came from rather than the settings surface.

import React, { useState } from 'react'
import FeedbackForm from '../../feedback/FeedbackForm'

interface FeedbackPaneProps {
  /** JPEG data URL stashed at menu-open, or null if capture failed/timed out. */
  screenshot: string | null
  /**
   * Leave the form. On compact this pops back to the rail list; at regular width it returns to the
   * last settings pane, because the detail column always shows something.
   */
  onDone: () => void
}

const FeedbackPane: React.FC<FeedbackPaneProps> = ({ screenshot, onDone }) => {
  const [note, setNote] = useState('')
  return <FeedbackForm screenshot={screenshot} note={note} onNoteChange={setNote} onDone={onDone} />
}

export default FeedbackPane
