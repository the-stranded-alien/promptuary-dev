/** Regular expressions, as JavaScript reads them. Runs in a worker (regex.worker.ts), so a slow pattern can be stopped. */
export interface Match { start: number; end: number; text: string; groups: { name: string; text: string | undefined }[] }
export interface RegexJob { pattern: string; flags: string; text: string; replace: string | null }
export interface RegexAnswer { error?: string; matches: Match[]; more: boolean; replaced?: string }
export const MOST = 1000

export function runRegex({ pattern, flags, text, replace }: RegexJob): RegexAnswer {
  let re: RegExp
  try { re = new RegExp(pattern, flags) } catch (e) {
    return { error: (e as Error).message.replace(/^Invalid regular expression: (?:\/.*\/[a-z]*: )?/s, '').replace(/^Invalid flags.*/, 'These options can’t be used together').replace(/\.?$/, '.'), matches: [], more: false }
  }
  const matches: Match[] = []
  let more = false
  const names = groupNames(pattern)
  const add = (m: RegExpExecArray) => { matches.push({ start: m.index, end: m.index + m[0].length, text: m[0], groups: m.slice(1).map((t, i) => ({ name: names[i] ?? String(i + 1), text: t as string | undefined })) }) }
  if (re.global) {
    for (const m of text.matchAll(re)) { if (matches.length === MOST) { more = true; break } add(m) }
  } else { const m = re.exec(text); if (m) add(m) }
  return { matches, more, replaced: replace === null ? undefined : text.replace(re, replace) }
}

/** The name of each capturing group, in order; null for the ones without. */
export function groupNames(pattern: string): (string | null)[] {
  const out: (string | null)[] = []
  let inClass = false
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i]
    if (c === '\\') i++
    else if (inClass) inClass = c !== ']'
    else if (c === '[') inClass = true
    else if (c === '(') {
      const name = /^\(\?<([^=!>][^>]*)>/.exec(pattern.slice(i))?.[1]
      if (name || pattern[i + 1] !== '?') out.push(name ?? null)
    }
  }
  return out
}
