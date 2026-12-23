/** What every tool page is made of: a header, options, text to type in, and a result. */
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import * as I from '@/icons'
import { useApp } from '@/context/App'
import { fill, setDraft, useDraft } from '@/lib/drafts'
import { detect, encodingOf, formatOf } from '@/lib/detect'
import { downloadBlob, formatSize, readText } from '@/lib/files'
import { useMyTools } from '@/lib/myTools'
import { attempt, plural, type Problem } from '@/lib/problem'
import { navigate } from '@/lib/router'
import { write } from '@/lib/store'
import { toolById, TOOLS } from '@/lib/tools'
import { Button, IconButton, Notice } from './ui'

/** Opens a tool with this text in it, and sets it up for that kind of text. */
export function openWith(id: string, text: string) {
  fill(id, text)
  if (id === 'convert-json-yaml-csv') {
    const from = formatOf(text)
    write('convert-from', from)
    write('convert-to', from === 'json' ? 'yaml' : 'json')
  }
  if (id === 'encode-decode') {
    const as = encodingOf(text)
    write('encode-way', as ? 'decode' : 'encode')
    if (as) write('encode-as', as)
  }
  if (id === 'markdown-table' && detect(text)[0]?.what === 'a Markdown table') setDraft(`${id}:to`, 'csv')
  if (id === 'json-graph') { setDraft(`${id}:format`, 'auto'); setDraft(`${id}:view`, 'graph') }
  if (id === 'qr-code') setDraft(`${id}:kind`, 'text')
  if (id === 'number-base') setDraft(`${id}:base`, '10')
  navigate(`/${id}`)
}

export function ToolPage({ id, children }: { id: string; children: ReactNode }) {
  const tool = toolById(id)!
  const { favourites, toggleFavourite, visit } = useMyTools()
  const on = favourites.includes(tool)
  useEffect(() => visit(id), [visit, id])
  useEffect(() => { document.title = `${tool.name} · Dev` }, [tool.name])
  return (
    <div className="tool-page">
      <header className="tool-head">
        <span className="tool-icon"><tool.icon size={22} /></span>
        <div className="tool-title">
          <div className="tool-name"><h1>{tool.name}</h1><IconButton label={on ? 'Remove from favourites' : 'Add to favourites'} icon={I.Star} className={on ? 'star is-on' : 'star'} onClick={() => toggleFavourite(id)} /></div>
          <p className="tool-blurb">{tool.blurb}</p>
        </div>
      </header>
      {children}
    </div>
  )
}

export const Options = ({ children }: { children: ReactNode }) => <div className="options" role="group" aria-label="Options">{children}</div>
export const Panes = ({ children }: { children: ReactNode }) => <div className="panes">{children}</div>

/** A choice in the options row. Always a real select, so it works the same everywhere. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <label className="choice"><span>{label}</span>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value as T)}>{options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>
    </label>
  )
}
export const Tick = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="check-row"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>
)

/** Text people type, paste, open or drop. */
export function TextPane({ label, value, onChange, placeholder, problem, example, mono = true, short, files = true, most, limit }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; problem?: Problem | null; example?: string; mono?: boolean; short?: boolean; files?: boolean
  /** longer texts aren't shown, which keeps the page quick */
  most?: number
  /** largest file, in MB */
  limit?: number
}) {
  const { toast } = useApp()
  const id = useId(), area = useRef<HTMLTextAreaElement>(null), picker = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const open = async (file?: File) => {
    if (!file) return
    const before = value
    try {
      onChange(await readText(file, limit))
      if (before.trim()) toast(`Opened ${file.name}.`, { action: { label: 'Undo', run: () => onChange(before) } })
    } catch (e) { toast((e as Error).message, { tone: 'danger' }) }
  }
  const goTo = () => {
    const el = area.current
    if (!el || problem?.at === undefined) return
    el.focus()
    el.setSelectionRange(problem.at, Math.min(value.length, problem.at + 1))
    const line = parseFloat(getComputedStyle(el).lineHeight)
    el.scrollTop = Math.max(0, ((problem.line ?? 1) - 4) * line)
  }
  return (
    <section className={`pane${over ? ' is-over' : ''}${short ? ' pane-short' : ''}`} aria-label={label}
      onDragOver={files ? (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); setOver(true) } } : undefined}
      onDragLeave={() => setOver(false)}
      onDrop={files ? (e) => { setOver(false); if (e.dataTransfer.files.length) { e.preventDefault(); void open(e.dataTransfer.files[0]) } } : undefined}>
      <div className="pane-head">
        <label htmlFor={id}>{label}</label>
        <div className="pane-actions">
          {!value && example !== undefined && <Button size="sm" variant="ghost" onClick={() => onChange(example)}>Try an example</Button>}
          {files && <Button size="sm" variant="ghost" icon={I.Upload} onClick={() => picker.current?.click()}>Open file</Button>}
          {files && <input ref={picker} type="file" hidden aria-label={`${label}: file`} onChange={(e) => { void open(e.target.files?.[0]); e.target.value = '' }} />}
          <IconButton label="Clear" icon={I.X} size={14} disabled={!value} onClick={() => { const before = value; onChange(''); area.current?.focus(); if (before.length > 20) toast('Cleared.', { action: { label: 'Undo', run: () => onChange(before) } }) }} />
        </div>
      </div>
      {most && value.length > most ? <p className="pane-empty">{formatSize(value.length)} of text. It’s too long to show here, and everything else works.<input id={id} className="sr-only" readOnly value={value.slice(0, 200)} /></p> :
      <textarea id={id} ref={area} className={mono ? 'mono' : undefined} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" aria-invalid={!!problem || undefined} aria-describedby={problem ? `${id}-problem` : undefined} />}
      {problem && (
        <div className="pane-problem" id={`${id}-problem`} role="status">
          <I.Warning size={16} />
          <p>{problem.line !== undefined && <b>Line {problem.line}, column {problem.column}. </b>}{problem.message}</p>
          {problem.at !== undefined && <Button size="sm" onClick={goTo}>Show me</Button>}
        </div>
      )}
    </section>
  )
}

export function useCopy() {
  const { toast } = useApp()
  return async (text: string, what = 'Copied.') => {
    try { await navigator.clipboard.writeText(text); toast(what, { tone: 'success' }) } catch { toast('The browser didn’t allow copying. Select the text and copy it yourself.', { tone: 'danger' }) }
  }
}

function UseIn({ text, from }: { text: string; from: string }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null)
  const id = useId()
  // The likeliest tools for this text come first
  const items = () => {
    const likely = detect(text).map((g) => toolById(g.tool)!)
    return [...new Set([...likely, ...TOOLS])].filter((t) => t.takesText && t.id !== from)
  }
  useEffect(() => {
    if (!open) return
    wrap.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus()
    const away = (e: Event) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])
  const onKey = (e: KeyboardEvent) => {
    if (!open) return
    const all = [...wrap.current!.querySelectorAll<HTMLElement>('[role=menuitem]')], at = all.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); button.current?.focus() }
    else if (e.key === 'Tab') setOpen(false)
    else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault()
      all[e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (at + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus()
    }
  }
  return (
    <div className="menu-wrap" ref={wrap} onKeyDown={onKey}>
      <button ref={button} type="button" className="btn btn-ghost btn-sm" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} disabled={!text} onClick={() => setOpen(!open)}><I.Send size={14} />Use in…</button>
      {open && (
        <div className="menu" role="menu" id={id} aria-label="Use in another tool">
          {items().map((t) => <button key={t.id} type="button" role="menuitem" tabIndex={-1} className="menu-item" onClick={() => openWith(t.id, text)}><t.icon size={16} />{t.name}</button>)}
        </div>
      )}
    </div>
  )
}

const COLOUR_LIMIT = 100_000
const JSON_PARTS = /("(?:[^"\\\n]|\\.)*")(\s*:)?|(-?\d[\d.eE+-]*)|\b(true|false|null)\b/g
/** JSON with coloured names and values. */
export function colourJson(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(JSON_PARTS)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const kind = m[1] ? (m[2] ? 'key' : 'string') : m[3] ? 'number' : 'word'
    out.push(<span key={m.index} className={`tok-${kind}`}>{m[1] ?? m[0]}</span>)
    if (m[2]) out.push(m[2])
    last = m.index + m[0].length
  }
  out.push(text.slice(last))
  return out
}

/** A finished text: copy it, save it, or carry on with it in another tool. */
export function ResultPane({ label, text, from, file, json, empty, notes = [], children }: {
  label: string; text: string; from: string; file: string; json?: boolean; empty: string; notes?: string[]; children?: ReactNode
}) {
  const copy = useCopy()
  const lines = text ? text.replace(/\n$/, '').split('\n').length : 0
  return (
    <section className="pane pane-result" aria-label={label}>
      <div className="pane-head">
        <h2>{label}</h2>
        {text && <span className="pane-count">{plural(lines, 'line')}, {plural(text.length, 'character')}</span>}
        <div className="pane-actions">
          <UseIn text={text} from={from} />
          <IconButton label="Download" icon={I.Download} disabled={!text} onClick={() => downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), file)} />
          <Button size="sm" variant="primary" icon={I.Copy} disabled={!text} onClick={() => void copy(text)}>Copy</Button>
        </div>
      </div>
      {notes.length > 0 && <Notice tone="warning">{notes.map((n) => <p key={n}>{n}</p>)}</Notice>}
      {children}
      {!text ? <p className="pane-empty">{empty}</p>
        : json && text.length <= COLOUR_LIMIT ? <pre tabIndex={0} aria-label={`${label}, text`}>{colourJson(text)}</pre>
        // Plain text fields stay quick with very long texts
        : <textarea className="mono" readOnly value={text} aria-label={`${label}, text`} spellCheck={false} />}
    </section>
  )
}

/** One value in a list, with its own Copy button. */
export function ValueRow({ name, value, hint }: { name: string; value: string; hint?: ReactNode }) {
  const copy = useCopy()
  return (
    <div className="value-row">
      <dt>{name}</dt>
      <dd>
        <div className="value-text"><span className="mono">{value}</span>{hint && <span className="value-hint">{hint}</span>}</div>
        <IconButton label={`Copy ${name}`} icon={I.Copy} disabled={!value} onClick={() => void copy(value, `${name} copied.`)} />
      </dd>
    </div>
  )
}

export interface Made { text: string; notes?: string[]; info?: string }
/** The commonest kind of tool: text in, another text out. Keep `work` the same between renders (useCallback). */
export function TextTool({ id, input, output, placeholder, example, file, json, options, work, empty = 'The result appears here as you type.', children }: {
  id: string; input: string; output: string; placeholder: string; example?: string; file: string; json?: boolean; options?: ReactNode; work: (text: string) => Made; empty?: string; children?: ReactNode
}) {
  const [text, setText] = useDraft(id, '')
  const later = useDeferredValue(text)
  const result = useMemo(() => (later.trim() ? attempt(() => work(later)) : null), [later, work])
  const problem = result && !result.ok ? result.problem : null, done = result?.ok ? result.value : null
  return (
    <ToolPage id={id}>
      {options && <Options>{options}</Options>}
      <Panes>
        <TextPane label={input} value={text} onChange={setText} placeholder={placeholder} example={example} problem={problem} />
        <ResultPane label={output} text={done?.text ?? ''} from={id} file={file} json={json} notes={done?.notes} empty={problem ? 'Fix the mistake on the left, and the result appears here.' : empty}>
          {done?.info && <p className="pane-info">{done.info}</p>}
        </ResultPane>
      </Panes>
      {children}
    </ToolPage>
  )
}
/** A saved choice that must be one of these: anything else falls back to the first. */
export const oneOf = <T extends string>(options: readonly (readonly [T, string])[], value: string, start = options[0][0]): T => (options.some(([v]) => v === value) ? (value as T) : start)
export const NumberField = ({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) => (
  <label className="choice"><span>{label}</span><input className="input number" type="number" min={min} max={max} value={value} onChange={(e) => { const n = Math.round(Number(e.target.value)); if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n))) }} /></label>
)
