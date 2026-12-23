import { useEffect, useMemo, useState } from 'react'
import * as I from '@/icons'
import { Options, Tick, ToolPage, useCopy } from '@/components/kit'
import { PlacePicker, placeName, sameCity, useMyPlaces } from '@/components/places'
import { Button, Field, IconButton, Notice } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { aheadText, clock, dayIn, dayShift, localPlace, readPhrase, shiftText, shortName, wallToMs, type Place } from '@/lib/places'
import { fields } from '@/lib/time'

const ID = 'time-zone-converter', two = (n: number) => String(n).padStart(2, '0')
const today = (zone: string) => { const f = fields(Date.now(), zone); return { date: `${f.y}-${two(f.mo)}-${two(f.d)}`, time: `${two(f.h)}:${two(f.mi)}` } }
export default function TimeZoneConverter() {
  const copy = useCopy(), my = useMyPlaces()
  const [phrase, setPhrase] = useDraft(ID, '')
  const [from, setFrom] = useDraft<Place>(`${ID}:from`, localPlace()), [start] = useState(() => today(from.zone))
  const [date, setDate] = useDraft(`${ID}:date`, start.date), [time, setTime] = useDraft(`${ID}:time`, start.time), [to, setTo] = useDraft<Place | null>(`${ID}:to`, null)
  const read = useMemo(() => (phrase.trim() ? readPhrase(phrase) : null), [phrase])
  // A sentence fills in the fields, once each time it changes
  const [used, setUsed] = useDraft(`${ID}:used`, '')
  useEffect(() => { if (!read || used === phrase) return; setUsed(phrase); setFrom(read.from); setTo(read.to); setTime(`${two(read.h)}:${two(read.mi)}`); setDate(read.date ?? today(read.from.zone).date) }, [read, phrase, used, setUsed, setFrom, setTo, setTime, setDate])
  const d = /^(\d{1,4})-(\d\d)-(\d\d)$/.exec(date), t = /^(\d\d):(\d\d)/.exec(time)
  const at = d && t ? wallToMs({ y: +d[1], mo: +d[2], d: +d[3], h: +t[1], mi: +t[2] }, from.zone) : null
  const list = [...(to && !my.places.some((p) => sameCity(p, to)) ? [to] : []), ...my.places].filter((p) => !sameCity(p, from))
  const line = (p: Place) => `${p.city}: ${clock(at!.ms, p.zone, my.twelve)}, ${dayIn(at!.ms, p.zone)}`
  return (
    <ToolPage id={ID}>
      <section className="card" aria-label="Time to convert">
        <Field label="Say it in words" htmlFor="tz-words" error={phrase.trim() && !read ? 'This can’t be read. Try “3pm IST to PST” or “2026-12-24 09:00 London in Tokyo”.' : null} hint="Such as “3pm IST to PST”. Or choose below."><input id="tz-words" className="input" value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder="3pm IST to PST" autoComplete="off" /></Field>
        <div className="time-from">
          <PlacePicker label="Where" value={from} onPick={setFrom} />
          <Field label="Date" htmlFor="tz-date"><input id="tz-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Time" htmlFor="tz-time"><input id="tz-time" className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
          <Button icon={I.Clock} onClick={() => { const n = today(from.zone); setDate(n.date); setTime(n.time) }}>Now</Button>
        </div>
        {at?.kind === 'skipped' && <Notice tone="warning">This time doesn’t exist in {from.city}: the clocks go forward over it. The times below are for the moment just after.</Notice>}
        {at?.kind === 'twice' && <Notice tone="warning">This time happens twice in {from.city}: the clocks go back over it. The times below are for the first one.</Notice>}
      </section>
      {!at ? <p className="pane-empty">Choose a date and a time.</p> : (
        <section className="card" aria-label="The same moment elsewhere">
          <div className="card-head"><h2>{clock(at.ms, from.zone, my.twelve)} in {from.city} is</h2><Options><Tick label="12-hour clock" checked={my.twelve} onChange={my.setTwelve} /><Button size="sm" icon={I.Copy} onClick={() => void copy([from, ...list].map(line).join('\n'))}>Copy all</Button></Options></div>
          <ul className="zones">{list.map((p) => { const shift = shiftText(dayShift(at.ms, p.zone, from.zone)); return (
            <li key={p.id} className={to && sameCity(p, to) ? 'is-main' : undefined}>
              <div className="grow"><b>{placeName(p)}</b><span className="muted">{shortName(at.ms, p.zone)}, {aheadText(at.ms, p.zone, from.zone).toLowerCase()}</span></div>
              <div className="zone-time"><b>{clock(at.ms, p.zone, my.twelve)}</b><span className="muted">{dayIn(at.ms, p.zone)}{shift && <span className="shift">{shift}</span>}</span></div>
              <IconButton label={`Copy ${p.city}`} icon={I.Copy} onClick={() => void copy(line(p))} />
              {my.places.some((x) => sameCity(x, p)) ? <IconButton label={`Remove ${p.city}`} icon={I.X} onClick={() => my.remove(p)} /> : <IconButton label={`Keep ${p.city} in the list`} icon={I.Plus} onClick={() => my.add(p)} />}
            </li>) })}</ul>
          <PlacePicker clear label="Add a place" onPick={my.add} />
        </section>
      )}
    </ToolPage>
  )
}
