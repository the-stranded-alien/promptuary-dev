/** The command for public/website-to-pdf.mjs. */
import { Problem } from './problem'

export function webAddress(text: string): string {
  const s = text.trim(), full = /^[a-z][\w+.-]*:\/\//i.test(s) ? s : `https://${s}`
  if (/\s/.test(s) || !URL.canParse(full)) throw new Problem('This isn’t a web address. Try one like https://example.com/docs/.')
  const u = new URL(full)
  if (!/^https?:$/.test(u.protocol)) throw new Problem('Only http and https addresses work.')
  if (!u.hostname.includes('.') && u.hostname !== 'localhost') throw new Problem('This isn’t a web address. Try one like https://example.com/docs/.')
  u.hash = ''
  return u.href
}
/** Safe to paste in any shell: what a shell would act on inside double quotes is written another way. */
const quote = (s: string) => `"${s.replace(/["$`\\!]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}"`
export function websiteCommand(o: { address: string; skip: string; most: number; old: boolean; small: boolean; whole: boolean; paper: string }): string {
  const skip = o.skip.split(',').map((s) => s.trim()).filter(Boolean).join(',')
  return ['node website-to-pdf.mjs', quote(o.address), o.whole && '--under /', skip && `--skip ${quote(skip)}`, o.most !== 5000 && `--max ${o.most}`, o.old && '--all-versions', o.small && '--small', o.paper !== 'A4' && `--paper ${o.paper}`].filter(Boolean).join(' ')
}
