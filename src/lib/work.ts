/** Runs one job in a worker of its own, and ends it if it takes too long. The page never freezes. */
import { useEffect, useState } from 'react'

export function useWork<J, A>(make: () => Worker, job: J | null, limit = 10_000, wait = 120): { answer: A | null; slow: boolean; busy: boolean } {
  const [state, setState] = useState<{ of: string; answer: A | null; slow: boolean }>({ of: '', answer: null, slow: false })
  const of = job === null ? '' : JSON.stringify(job)
  useEffect(() => {
    if (!of) return
    let worker: Worker | null = null, stop: ReturnType<typeof setTimeout> | undefined
    const start = setTimeout(() => {
      const w = worker = make(), end = (answer: A | null, slow = false) => { clearTimeout(stop); w.terminate(); setState({ of, answer, slow }) }
      stop = setTimeout(() => end(null, true), limit)
      w.onmessage = (e: MessageEvent<A>) => end(e.data)
      w.onerror = () => end({ error: 'The browser couldn’t do this.' } as A)
      w.postMessage(JSON.parse(of))
    }, wait)
    return () => { clearTimeout(start); clearTimeout(stop); worker?.terminate() }
  }, [of, make, limit, wait])
  return of ? { answer: state.of === of ? state.answer : null, slow: state.of === of && state.slow, busy: state.of !== of } : { answer: null, slow: false, busy: false }
}
