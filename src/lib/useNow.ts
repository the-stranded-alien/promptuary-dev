import { useEffect, useState } from 'react'
/** The time, kept fresh. Checks twice as often as it shows, so that clocks change together. */
export function useNow(every = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow((was) => { const n = Date.now(); return Math.floor(n / every) === Math.floor(was / every) ? was : n }), every / 2); return () => clearInterval(t) }, [every])
  return now
}
