import { optimize, type Config } from 'svgo/browser'
import { Problem } from './problem'

export function cleanSvg(text: string, { precision = 2, ids = true, size = false } = {}): string {
  if (!/<svg[\s>]/i.test(text)) throw new Problem('This isn’t an SVG. It has an <svg> tag.')
  const config: Config = { multipass: true, floatPrecision: precision, plugins: [{ name: 'preset-default', params: { overrides: ids ? {} : { cleanupIds: false } } }, 'removeScripts', ...(size ? (['removeDimensions'] as const) : [])] }
  try { return optimize(text, config).data } catch (e) {
    const x = e as Error & { line?: number; column?: number; reason?: string }
    if (!x.line) throw new Problem('This SVG can’t be read. Check that every tag is closed.')
    const at = text.split('\n').slice(0, x.line - 1).reduce((n, l) => n + l.length + 1, 0) + Math.max(0, (x.column ?? 1) - 1)
    throw new Problem('This SVG can’t be read. Check the tag here.', text, Math.min(at, text.length))
  }
}
