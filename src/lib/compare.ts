/** Two texts, line by line, with the changed words inside each line. */
import { createTwoFilesPatch, diffArrays, diffWordsWithSpace } from 'diff'

export interface Part { text: string; changed: boolean }
export interface Side { line: number; text: string; parts?: Part[] }
export interface Row { kind: 'same' | 'deleted' | 'added' | 'changed'; left?: Side; right?: Side }
export interface Comparison { rows: Row[]; added: number; deleted: number; changed: number }
export interface CompareOptions { ignoreSpace?: boolean; ignoreCase?: boolean }

export const lines = (text: string) => { const l = text.replace(/\r\n?/g, '\n').split('\n'); if (l.at(-1) === '') l.pop(); return l }

function words(a: string, b: string): [Part[], Part[]] | null {
  if (a.length + b.length > 4000) return null
  const parts = diffWordsWithSpace(a, b)
  const kept = parts.filter((p) => !p.added && !p.removed).reduce((n, p) => n + p.value.trim().length, 0)
  // Lines with next to nothing in common read better whole
  if (kept < Math.min(a.trim().length, b.trim().length) * 0.25) return null
  return [
    parts.filter((p) => !p.added).map((p) => ({ text: p.value, changed: !!p.removed })),
    parts.filter((p) => !p.removed).map((p) => ({ text: p.value, changed: !!p.added })),
  ]
}

/** null when the texts are too different to compare in a few seconds. */
export function compare(before: string, after: string, o: CompareOptions = {}, timeout = 4000): Comparison | null {
  const a = lines(before), b = lines(after)
  const key = (s: string) => { let k = s; if (o.ignoreSpace) k = k.replace(/\s+/g, ' ').trim(); if (o.ignoreCase) k = k.toLowerCase(); return k }
  const changes = diffArrays(a.map(key), b.map(key), { timeout })
  if (!changes) return null
  const out: Comparison = { rows: [], added: 0, deleted: 0, changed: 0 }
  let l = 0, r = 0
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i]
    if (!c.added && !c.removed) {
      for (let k = 0; k < c.value.length; k++, l++, r++) out.rows.push({ kind: 'same', left: { line: l + 1, text: a[l] }, right: { line: r + 1, text: b[r] } })
      continue
    }
    const next = changes[i + 1], pair = next && !!next.added !== !!c.added && (next.added || next.removed)
    if (pair) i++
    const gone = (c.removed ? c : pair ? next : null)?.value.length ?? 0, came = (c.added ? c : pair ? next : null)?.value.length ?? 0
    for (let k = 0; k < Math.max(gone, came); k++) {
      const left: Side | undefined = k < gone ? { line: l + 1, text: a[l++] } : undefined
      const right: Side | undefined = k < came ? { line: r + 1, text: b[r++] } : undefined
      if (left && right) {
        const w = words(left.text, right.text)
        if (w) { left.parts = w[0]; right.parts = w[1] }
        out.changed++
        out.rows.push({ kind: 'changed', left, right })
      } else if (left) { out.deleted++; out.rows.push({ kind: 'deleted', left }) }
      else { out.added++; out.rows.push({ kind: 'added', right }) }
    }
  }
  return out
}

/** A patch that git and `patch` can read, or null if it takes too long. */
export const patch = (before: string, after: string) => createTwoFilesPatch('before.txt', 'after.txt', before, after, undefined, undefined, { context: 3, timeout: 4000 }) ?? null

/** Long runs without a change are folded, keeping a few lines around each change. */
export type Block = { rows: Row[]; folded: false } | { rows: Row[]; folded: true }
export function fold(rows: Row[], around = 3): Block[] {
  const near = new Uint8Array(rows.length)
  rows.forEach((row, i) => { if (row.kind !== 'same') near.fill(1, Math.max(0, i - around), Math.min(rows.length, i + around + 1)) })
  const out: Block[] = []
  for (let i = 0; i < rows.length;) {
    let j = i
    while (j < rows.length && near[j] === near[i]) j++
    // Folding a line or two saves nothing
    const folded = !near[i] && j - i > 3
    const last = out.at(-1)
    if (!folded && last && !last.folded) last.rows.push(...rows.slice(i, j))
    else out.push({ rows: rows.slice(i, j), folded })
    i = j
  }
  return out
}
