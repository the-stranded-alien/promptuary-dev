/** Choosing cities, and the list of the ones someone cares about. The time tools share it. */
import { useId, useMemo, useState } from 'react'
import * as I from '@/icons'
import { localPlace, placeById, searchPlaces, shortName, type Place } from '@/lib/places'
import { useSaved } from '@/lib/store'

const START = ['America/Los_Angeles#Los Angeles', 'America/New_York#New York', 'Europe/London#London', 'Asia/Dubai#Dubai', 'Asia/Kolkata#Mumbai', 'Asia/Singapore#Singapore', 'Asia/Tokyo#Tokyo', 'Australia/Sydney#Sydney']
export const sameCity = (a: Place, b: Place) => a.id === b.id
export function useMyPlaces() {
  const [ids, setIds] = useSaved<string[]>('time-places', START)
  const [twelve, setTwelve] = useSaved('time-twelve', false)
  const places = useMemo(() => [...new Map(ids.map(placeById).filter((p): p is Place => !!p).map((p) => [p.id, p])).values()], [ids])
  return {
    places, twelve, setTwelve,
    add: (p: Place) => setIds((l) => (l.includes(p.id) ? l : [...l, p.id])),
    remove: (p: Place) => setIds((l) => l.filter((x) => x !== p.id)),
    shift: (p: Place, by: -1 | 1) => setIds((l) => { const known = l.filter((x) => placeById(x)), at = known.indexOf(p.id), to = at + by; if (at < 0 || to < 0 || to >= known.length) return l; const n = [...known]; [n[at], n[to]] = [n[to], n[at]]; return n }),
    reset: (l: Place[]) => setIds(l.map((p) => p.id)),
  }
}
export const placeName = (p: Place) => (p.country && p.country !== p.city ? `${p.city}, ${p.country}` : p.city)

/** A field that finds a city, country or short name as you type. */
export function PlacePicker({ label, value, onPick, clear }: { label: string; value?: Place; onPick: (p: Place) => void; clear?: boolean }) {
  const id = useId()
  const [text, setText] = useState<string | null>(null), [active, setActive] = useState(0)
  const [now] = useState(() => Date.now())
  const open = text !== null, found = useMemo(() => (text?.trim() ? searchPlaces(text) : open ? [localPlace(), ...START.map((s) => placeById(s)!)].filter((p, i, l) => l.findIndex((x) => x.id === p.id) === i).slice(0, 8) : []), [text, open])
  const pick = (p: Place) => { onPick(p); setText(clear ? '' : null); setActive(0); if (clear) setText(null) }
  return (
    <div className="combo" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setText(null) }}>
      <label className="field-label" htmlFor={id}>{label}</label>
      <input id={id} className="input" role="combobox" aria-expanded={open && found.length > 0} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={open && found[active] ? `${id}-${active}` : undefined} autoComplete="off" spellCheck={false}
        placeholder={value ? placeName(value) : 'City, country or short name'} value={text ?? (value ? placeName(value) : '')}
        onFocus={() => { setText(''); setActive(0) }} onClick={() => setText((t) => t ?? '')} onChange={(e) => { setText(e.target.value); setActive(0) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) setText(''); else setActive(Math.min(found.length - 1, active + 1)) } else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(0, active - 1)) }
          else if (e.key === 'Enter' && open && found[active]) { e.preventDefault(); pick(found[active]) } else if (e.key === 'Escape' && open) { e.stopPropagation(); setText(null) }
        }} />
      {open && found.length > 0 && <ul id={`${id}-list`} role="listbox" aria-label={label} className="combo-list">{found.map((p, i) => <li key={p.id} id={`${id}-${i}`} role="option" aria-selected={i === active} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => pick(p)}><span>{placeName(p)}</span><span className="muted">{shortName(now, p.zone)}</span></li>)}</ul>}
      {open && text?.trim() && !found.length && <p className="combo-list combo-none"><I.Info size={14} />No city, country or short name like “{text}”.</p>}
    </div>
  )
}
