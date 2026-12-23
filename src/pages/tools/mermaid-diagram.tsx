import { useEffect, useId, useRef, useState } from 'react'
import * as I from '@/icons'
import { Choice, Options, TextPane, ToolPage, useCopy } from '@/components/kit'
import { Button, IconButton } from '@/components/ui'
import { useApp } from '@/context/App'
import { useDraft } from '@/lib/drafts'
import { downloadBlob } from '@/lib/files'
import { drawMermaid, EXAMPLES, svgToPng } from '@/lib/mermaid'
import { Problem } from '@/lib/problem'

const ID = 'mermaid-diagram'
export default function MermaidDiagram() {
  const { dark, highContrast, toast } = useApp()
  const copy = useCopy()
  const [text, setText] = useDraft(ID, EXAMPLES[0].text)
  const [zoom, setZoom] = useState(0)
  const [state, setState] = useState<{ svg: string; problem: Problem | null; w: number; h: number }>({ svg: '', problem: null, w: 0, h: 0 })
  const id = `m${useId().replace(/\W/g, '')}`, box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let live = true
    const wait = setTimeout(() => {
      if (!text.trim()) { setState({ svg: '', problem: null, w: 0, h: 0 }); return }
      drawMermaid(id, text, { dark, strong: highContrast }).then((r) => { if (live) setState({ ...r, problem: null }) }, (e: unknown) => { if (live) setState((s) => ({ ...s, problem: e instanceof Problem ? e : new Problem('This diagram can’t be drawn.') })) })
    }, 200)
    return () => { live = false; clearTimeout(wait) }
  }, [text, dark, highContrast, id])
  // The picture is parsed as SVG, never put in as HTML
  useEffect(() => {
    const el = box.current
    if (!el) return
    el.replaceChildren()
    if (!state.svg) return
    const svg = document.importNode(new DOMParser().parseFromString(state.svg, 'image/svg+xml').documentElement, true)
    svg.setAttribute('aria-hidden', 'true')
    el.append(svg)
  }, [state.svg])
  const which = EXAMPLES.find((e) => e.text === text)?.id ?? 'own'
  const png = async () => { try { downloadBlob(await svgToPng(state), 'diagram.png') } catch { toast('This browser couldn’t make a PNG. Download the SVG instead.', { tone: 'danger' }) } }
  return (
    <ToolPage id={ID}>
      <Options>
        <Choice label="Start from" value={which} options={[...(which === 'own' ? [['own', 'Your own'] as const] : []), ...EXAMPLES.map((e) => [e.id, e.name] as const)]} onChange={(v) => { const e = EXAMPLES.find((x) => x.id === v); if (!e) return; const before = text; setText(e.text); if (which === 'own' && before.trim()) toast('Changed to the example.', { action: { label: 'Undo', run: () => setText(before) } }) }} />
      </Options>
      <div className="graph-page">
        <TextPane label="Diagram text" value={text} onChange={setText} example={EXAMPLES[0].text} placeholder="flowchart LR&#10;  A --> B" problem={state.problem} />
        <section className="graph drawing" aria-label="Diagram">
          <div className="drawing-scroll" tabIndex={0} role="img" aria-label="Diagram drawn from the text"><div ref={box} className={zoom ? 'drawing-in' : 'drawing-in is-fit'} style={zoom ? { width: state.w * zoom } : undefined} /></div>
          <div className="graph-top"><Button size="sm" disabled={!state.svg} icon={I.Copy} onClick={() => void copy(state.svg, 'SVG copied.')}>Copy SVG</Button><Button size="sm" disabled={!state.svg} onClick={() => downloadBlob(new Blob([state.svg], { type: 'image/svg+xml' }), 'diagram.svg')}>SVG</Button><Button size="sm" disabled={!state.svg} onClick={() => void png()}>PNG</Button></div>
          <div className="graph-zoom" role="group" aria-label="Zoom"><IconButton label="Zoom out" icon={I.Minus} onClick={() => setZoom(Math.max(0.25, (zoom || 1) / 1.25))} /><span className="mono">{zoom ? `${Math.round(zoom * 100)}%` : 'Fit'}</span><IconButton label="Zoom in" icon={I.Plus} onClick={() => setZoom(Math.min(4, (zoom || 1) * 1.25))} /><IconButton label="Show everything" icon={I.Fit} onClick={() => setZoom(0)} /></div>
        </section>
      </div>
    </ToolPage>
  )
}
