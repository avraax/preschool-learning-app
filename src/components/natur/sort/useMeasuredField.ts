// The zones container's CONTENT box, measured — every Natur game sizes its zones from the room it really
// has, never from a tuned percentage. Measured synchronously before the first paint (a layout effect's
// setState re-renders before the browser paints): waiting for the observer's first callback painted one
// frame of the unmeasured fallback (owner, 2026-12-19).
import { useLayoutEffect, useRef, useState } from 'react'

export interface MeasuredField {
  /** Content width/height (padding excluded). */
  w: number
  h: number
  /** The content box's offset in the board (for a layer drawn over the field, e.g. Livet's arrows). */
  x: number
  y: number
  /** The padding — an absolutely-positioned child is measured from the PADDING edge, so it adds this. */
  pl: number
  pt: number
}

export function useMeasuredField() {
  const ref = useRef<HTMLDivElement | null>(null)
  const [field, setField] = useState<MeasuredField>({ w: 0, h: 0, x: 0, y: 0, pl: 0, pt: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const cs = getComputedStyle(el)
      const pl = parseFloat(cs.paddingLeft)
      const pt = parseFloat(cs.paddingTop)
      const next = {
        w: el.clientWidth - pl - parseFloat(cs.paddingRight),
        h: el.clientHeight - pt - parseFloat(cs.paddingBottom),
        x: el.offsetLeft + pl,
        y: el.offsetTop + pt,
        pl,
        pt,
      }
      setField((f) => (f.w === next.w && f.h === next.h && f.x === next.x && f.y === next.y && f.pl === next.pl && f.pt === next.pt ? f : next))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { ref, field }
}
