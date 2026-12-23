import { useEffect, useId, useRef, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from 'react'
import * as I from '@/icons'
import { useApp } from '@/context/App'

// ---------------------------------------------------------------- buttons

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'md' | 'lg' | 'sm'
  icon?: I.IconComponent
  busy?: boolean
}

export function Button({ variant = 'secondary', size = 'md', icon: Icon, busy, children, className, disabled, ...rest }: BtnProps) {
  return (
    <button type="button" className={`btn btn-${variant} btn-${size}${className ? ` ${className}` : ''}`} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {busy ? <span className="spinner" aria-hidden="true" /> : Icon ? <Icon size={size === 'sm' ? 14 : 16} /> : null}
      {children}
    </button>
  )
}

export function IconButton({ label, icon: Icon, danger, className, size = 16, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: I.IconComponent; danger?: boolean; size?: number }) {
  return (
    <button type="button" className={`pr-icon-btn${className ? ` ${className}` : ''}`} aria-label={label} data-tooltip={label} data-danger={danger || undefined} {...rest}>
      <Icon size={size} />
    </button>
  )
}

// ---------------------------------------------------------------- form controls

export function Field({ label, hint, children, htmlFor, error }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string; error?: string | null }) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={htmlFor}>{label}</label>
      {children}
      {error ? <p className="field-error" role="alert">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  )
}

export function Segmented<T extends string>({ label, value, options, onChange, columns, hideLabel }: {
  label: string
  value: T
  options: { value: T; label: string; hint?: string }[]
  onChange: (v: T) => void
  columns?: number
  hideLabel?: boolean
}) {
  const name = useId()
  return (
    <fieldset className="segmented-wrap">
      <legend className={hideLabel ? 'sr-only' : 'field-label'}>{label}</legend>
      <div className={`segmented${options.some((o) => o.hint) ? ' segmented-cards' : ''}`} style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}>
        {options.map((o) => (
          <label key={o.value} className="seg-option" data-checked={value === o.value || undefined}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span className="seg-label">{o.label}</span>
            {o.hint && <span className="seg-hint">{o.hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Slider({ label, value, min, max, step = 1, onChange, format = String, id }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string; id?: string
}) {
  const auto = useId()
  const inputId = id ?? auto
  return (
    <div className="field">
      <div className="slider-head">
        <label className="field-label" htmlFor={inputId}>{label}</label>
        <output className="slider-value" htmlFor={inputId}>{format(value)}</output>
      </div>
      <input id={inputId} className="slider" type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))}
        style={{ ['--fill' as string]: `${((value - min) / (max - min)) * 100}%` }} />
    </div>
  )
}

export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <div className="switch-row">
      <div>
        <label htmlFor={id} className="switch-label">{label}</label>
        {hint && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
      </div>
      <button id={id} type="button" role="switch" aria-checked={checked} aria-describedby={hint ? `${id}-hint` : undefined} className="switch" onClick={() => onChange(!checked)}>
        <span className="switch-thumb" />
      </button>
    </div>
  )
}

export function Progress({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100)
  return (
    <div className="progress-wrap" aria-live="polite">
      <div className="progress-head"><span>{label}</span><span className="mono">{pct}%</span></div>
      <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className="progress-bar" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warning' | 'danger' | 'success'; children: ReactNode }) {
  const Icon = tone === 'success' ? I.CheckCircle : tone === 'info' ? I.Info : I.Warning
  return (
    <div className={`notice notice-${tone}`} role={tone === 'danger' ? 'alert' : undefined}>
      <Icon size={16} />
      <div>{children}</div>
    </div>
  )
}

export const Kbd = ({ children }: { children: ReactNode }) => <kbd className="kbd">{children}</kbd>

// ---------------------------------------------------------------- dialog

// Open dialogs, the newest last. Only that one answers to the keyboard and shows messages:
// nothing behind a dialog can be reached.
let openDialogs: string[] = []
const dialogListeners = new Set<() => void>()
const setOpenDialogs = (next: string[]) => { openDialogs = next; dialogListeners.forEach((l) => l()) }
const subscribeDialogs = (l: () => void) => { dialogListeners.add(l); return () => { dialogListeners.delete(l) } }
const useTopDialog = () => useSyncExternalStore(subscribeDialogs, () => openDialogs.at(-1) ?? null, () => null)

export function Dialog({ title, note, onClose, children, wide, className, footer }: { title: string; note?: string; onClose: () => void; children: ReactNode; wide?: boolean; className?: string; footer?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const top = useTopDialog()
  // Pages pass a new function each time they draw. The focus must not move because of that.
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const el = ref.current
    const first = el?.querySelector<HTMLElement>('[data-autofocus], input, button:not([data-close]), [tabindex="0"]')
    ;(el?.querySelector<HTMLElement>('[data-autofocus]') ?? first ?? el)?.focus()
    setOpenDialogs([...openDialogs, titleId])
    const onKey = (e: KeyboardEvent) => {
      if (openDialogs.at(-1) !== titleId) return
      if (e.key === 'Escape') { e.stopPropagation(); close.current() }
      if (e.key === 'Tab' && el) {
        const items = [...el.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex="0"]')]
        if (!items.length) return
        const a = items[0], z = items[items.length - 1]
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => { document.removeEventListener('keydown', onKey, true); setOpenDialogs(openDialogs.filter((id) => id !== titleId)); prev?.focus?.() }
  }, [titleId])
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} className={`dialog${wide ? ' dialog-wide' : ''}${className ? ` ${className}` : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="dialog-head">
          <div><h2 id={titleId}>{title}</h2>{note && <p className="field-hint">{note}</p>}</div>
          <IconButton label="Close" icon={I.X} onClick={onClose} data-close />
        </div>
        <div className="dialog-body">{children}</div>
        {footer && <div className="dialog-foot">{footer}</div>}
        {top === titleId && <Toasts inDialog />}
      </div>
    </div>
  )
}

export function ConfirmHost() {
  const { confirmState: c, settleConfirm } = useApp()
  if (!c) return null
  return (
    <Dialog title={c.title} onClose={() => settleConfirm(false)} footer={
      <>
        <Button onClick={() => settleConfirm(false)} data-autofocus={c.danger || undefined}>Cancel</Button>
        <Button variant={c.danger ? 'danger' : 'primary'} onClick={() => settleConfirm(true)} data-autofocus={!c.danger || undefined}>{c.confirm}</Button>
      </>
    }>
      {c.body && <p className="muted">{c.body}</p>}
    </Dialog>
  )
}

export function Toasts({ inDialog }: { inDialog?: boolean }) {
  const { toasts, dismissToast } = useApp()
  const top = useTopDialog()
  if (top && !inDialog) return null
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast${t.tone ? ` toast-${t.tone}` : ''}`}>
          {t.tone === 'success' ? <I.CheckCircle size={16} /> : t.tone === 'danger' ? <I.Warning size={16} /> : <I.Info size={16} />}
          <span>{t.message}</span>
          {t.action && <button type="button" className="toast-action" onClick={() => { t.action!.run(); dismissToast(t.id) }}>{t.action.label}</button>}
          <IconButton label="Dismiss" icon={I.X} size={14} onClick={() => dismissToast(t.id)} />
        </div>
      ))}
    </div>
  )
}
