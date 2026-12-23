/** A mistake in what someone typed: a sentence they can act on, and where it is. */
export class Problem extends Error {
  readonly at?: number
  readonly line?: number
  readonly column?: number
  constructor(message: string, text?: string, at?: number) {
    super(message)
    this.name = 'Problem'
    if (text !== undefined && at !== undefined) {
      const before = text.slice(0, at)
      this.at = at
      this.line = before.split('\n').length
      this.column = at - before.lastIndexOf('\n')
    }
  }
}

export type Result<T> = { ok: true; value: T } | { ok: false; problem: Problem }

export function attempt<T>(run: () => T): Result<T> {
  try {
    return { ok: true, value: run() }
  } catch (e) {
    return { ok: false, problem: e instanceof Problem ? e : new Problem(e instanceof Error ? e.message : 'Something went wrong.') }
  }
}

/** "1, 2 and 3" */
export const listText = (items: (string | number)[], word = 'and') => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${word} ${items.at(-1)}`)
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`
