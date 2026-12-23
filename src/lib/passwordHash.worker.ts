import { Problem } from './problem'
import { runHash, type HashAnswer, type HashJob } from './passwordHash'

self.onmessage = (e: MessageEvent<HashJob>) => {
  const start = performance.now()
  let answer: Omit<HashAnswer, 'took'>
  try { answer = runHash(e.data) } catch (x) { answer = { error: x instanceof Problem ? x.message : 'The browser couldn’t do this. Try less memory.' } }
  self.postMessage({ ...answer, took: performance.now() - start })
}
