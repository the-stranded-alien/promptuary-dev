import { attempt } from './problem'
import { cleanSvg } from './svg'

export type SvgJob = { text: string; precision: number; ids: boolean; size: boolean }
export type SvgAnswer = { text?: string; error?: string; at?: number }
self.onmessage = (e: MessageEvent<SvgJob>) => {
  const r = attempt(() => cleanSvg(e.data.text, e.data))
  self.postMessage((r.ok ? { text: r.value } : { error: r.problem.message, at: r.problem.at }) satisfies SvgAnswer)
}
