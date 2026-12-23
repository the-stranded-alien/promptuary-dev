import { useMemo } from 'react'
import { ToolPage, useCopy, ValueRow } from '@/components/kit'
import { Field, Notice } from '@/components/ui'
import { contrast, formats, readColour, shades, toHex, type Colour } from '@/lib/colour'
import { useDraft } from '@/lib/drafts'
import { attempt, type Result } from '@/lib/problem'

const ID = 'colour-converter'
const LEVELS: [string, number, string][] = [['Normal text', 4.5, 'AA'], ['Large text and icons', 3, 'AA'], ['Normal text, strict', 7, 'AAA']]

function ColourField({ id, label, text, result, onChange }: { id: string; label: string; text: string; result: Result<Colour>; onChange: (v: string) => void }) {
  return (
    <Field label={label} htmlFor={id} error={result.ok ? null : result.problem.message}>
      <div className="inline">
        <input type="color" className="picker" aria-label={`${label}: pick`} value={result.ok ? toHex({ ...result.value, a: 1 }).toLowerCase() : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} />
        <input id={id} className="input code-input" value={text} onChange={(e) => onChange(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="off" />
      </div>
    </Field>
  )
}

export default function Colours() {
  const [text, setText] = useDraft(ID, '#0B7560')
  const [behind, setBehind] = useDraft(`${ID}:behind`, '#FFFFFF')
  const copy = useCopy()
  const a = useMemo(() => attempt(() => readColour(text)), [text]), b = useMemo(() => attempt(() => readColour(behind)), [behind])
  const colour = a.ok ? a.value : null, ratio = a.ok && b.ok ? contrast(a.value, b.value) : null
  const set = useMemo(() => (a.ok ? shades(a.value) : []), [a])
  return (
    <ToolPage id={ID}>
      <div className="panes panes-auto">
        <section className="card" aria-label="Colour">
          <ColourField id="colour-in" label="Colour" text={text} result={a} onChange={setText} />
          {colour?.note && <Notice>{colour.note}</Notice>}
          <div className="swatch-big" style={{ ['--shown' as string]: colour ? toHex(colour) : 'transparent' }} />
          {colour ? <dl className="values">{formats(colour).map((f) => <ValueRow key={f.name} name={f.name} value={f.value} />)}</dl> : <p className="pane-empty">Try a HEX value, rgb(), hsl(), oklch() or a name like teal.</p>}
        </section>
        <section className="card" aria-label="Contrast">
          <ColourField id="colour-behind" label="On this background" text={behind} result={b} onChange={setBehind} />
          {ratio !== null && a.ok && b.ok && (
            <>
              <div className="sample" aria-hidden="true" style={{ ['--shown' as string]: toHex(b.value), ['--ink' as string]: toHex(a.value) }}><b>Large text</b><span>Normal text on this background</span></div>
              <p className="ratio" role="status"><b>{(Math.floor(ratio * 100) / 100).toFixed(2)}</b> to 1 contrast</p>
              <dl className="claims">{LEVELS.map(([name, need, level]) => <div key={name}><dt>{name} <span className="muted">{level}, {need}</span></dt><dd className={ratio >= need ? 'is-pass' : 'is-fail'}>{ratio >= need ? 'Passes' : 'Fails'}</dd></div>)}</dl>
            </>
          )}
        </section>
      </div>
      {set.length > 0 && (
        <section className="card" aria-label="Shades">
          <div className="card-head"><h2>Shades</h2><button type="button" className="btn btn-secondary btn-sm" onClick={() => void copy(set.map((s) => `--colour-${s.step}: ${s.hex};`).join('\n'), 'CSS copied.')}>Copy as CSS</button></div>
          <ul className="shades">{set.map((s) => <li key={s.step}><button type="button" aria-label={`${s.step}, ${s.hex}: copy`} onClick={() => void copy(s.hex, `${s.hex} copied.`)}><span className="shade" style={{ ['--shown' as string]: s.hex }} /><b>{s.step}</b><span className="mono">{s.hex}</span></button></li>)}</ul>
        </section>
      )}
    </ToolPage>
  )
}
