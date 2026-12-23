import { runRegex, type RegexJob } from './regex'

self.onmessage = (e: MessageEvent<RegexJob>) => (self as unknown as { postMessage(m: unknown): void }).postMessage(runRegex(e.data))
