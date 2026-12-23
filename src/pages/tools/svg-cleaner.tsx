import { useMemo } from 'react'
import * as I from '@/icons'
import { Choice, Options, Panes, ResultPane, TextPane, Tick, ToolPage, useCopy } from '@/components/kit'
import { Button } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { formatSize } from '@/lib/files'
import { Problem } from '@/lib/problem'
import { svgAddress } from '@/lib/svgAddress'
import type { SvgAnswer, SvgJob } from '@/lib/svg.worker'
import { useWork } from '@/lib/work'

const ID = 'svg-cleaner', DIGITS = [['1', '1 (smallest)'], ['2', '2'], ['3', '3'], ['5', '5 (exact)']] as const, make = () => new Worker(new URL('../../lib/svg.worker.ts', import.meta.url), { type: 'module' })
const EXAMPLE = '<?xml version="1.0" encoding="UTF-8"?>\n<!-- Generator: a drawing program -->\n<svg width="120" height="120" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">\n  <title>Leaf</title>\n  <g id="Page-1" stroke="none" fill="none" fill-rule="evenodd">\n    <g id="Leaf">\n      <circle fill="#E3F5F0" cx="60.0000" cy="60.0000" r="56.0000"></circle>\n      <path d="M60.0000,24.00000 C84.123456,40.98765 88.00000,68.00000 60.00000,96.00000 C32.00000,68.00000 35.87654,40.98765 60.00000,24.00000 Z" fill="#21A98D"></path>\n    </g>\n  </g>\n</svg>'
export default function SvgCleaner() {
  const copy = useCopy()
  const [text, setText] = useDraft(ID, EXAMPLE), [digits, setDigits] = useDraft<(typeof DIGITS)[number][0]>(`${ID}:digits`, '2'), [ids, setIds] = useDraft<boolean>(`${ID}:ids`, true), [size, setSize] = useDraft<boolean>(`${ID}:size`, false)
  const { answer, slow, busy } = useWork<SvgJob, SvgAnswer>(make, text.trim() ? { text, precision: Number(digits), ids, size } : null)
  const problem = useMemo(() => (slow ? new Problem('This SVG took too long, so it was stopped.') : answer?.error ? new Problem(answer.error, answer.at === undefined ? undefined : text, answer.at) : null), [slow, answer, text])
  const out = answer?.text ?? '', was = new Blob([text]).size, now = new Blob([out]).size
  return (
    <ToolPage id={ID}>
      <Options><Choice label="Digits after the point" value={digits} options={DIGITS} onChange={setDigits} /><Tick label="Remove unused ids" checked={ids} onChange={setIds} /><Tick label="Fit its container (no width and height)" checked={size} onChange={setSize} /></Options>
      <Panes>
        <TextPane label="Your SVG" value={text} onChange={setText} example={EXAMPLE} placeholder="Paste an SVG, or drop a file" problem={busy ? null : problem} />
        <ResultPane label="Cleaned" text={out} from={ID} file="cleaned.svg" empty={problem ? 'Fix the mistake on the left, and the result appears here.' : 'The smaller SVG appears here.'}>{out && <p className="pane-info">{formatSize(was)} became {formatSize(now)}{now < was ? `, ${Math.round((1 - now / was) * 100)}% smaller` : ''}.</p>}</ResultPane>
      </Panes>
      {out && <section className="card" aria-label="Look"><div className="card-head"><h2>Before and after</h2><Button size="sm" icon={I.Copy} onClick={() => void copy(`background-image: url("${svgAddress(out)}");`, 'CSS copied.')}>Copy for CSS</Button></div><div className="two-pictures"><figure><img src={svgAddress(text)} alt="Your SVG" /><figcaption>Yours</figcaption></figure><figure><img src={svgAddress(out)} alt="The cleaned SVG" /><figcaption>Cleaned</figcaption></figure></div></section>}
    </ToolPage>
  )
}
