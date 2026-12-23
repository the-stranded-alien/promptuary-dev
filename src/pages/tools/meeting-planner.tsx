import { useMemo, useState } from 'react'
import * as I from '@/icons'
import { Choice, Options, Tick, ToolPage, useCopy } from '@/components/kit'
import { PlacePicker, placeName, sameCity, useMyPlaces } from '@/components/places'
import { Button, IconButton, Slider } from '@/components/ui'
import { useDraft } from '@/lib/drafts'
import { clock, dayIn, dayShift, localPlace, shiftText, shortName, wallToMs } from '@/lib/places'
import { useSaved } from '@/lib/store'
import { fields } from '@/lib/time'

const ID = 'meeting-planner', LONG = [['30', '30 minutes'], ['45', '45 minutes'], ['60', '1 hour'], ['90', '1½ hours'], ['120', '2 hours']] as const
const HOURS = Array.from({ length: 24 }, (_, h) => [String(h), `${String(h).padStart(2, '0')}:00`] as const)
export default function MeetingPlanner() {
  const copy = useCopy(), my = useMyPlaces(), here = localPlace()
  const [first] = useState(() => { const f = fields(Date.now(), here.zone); return `${f.y}-${String(f.mo).padStart(2, '0')}-${String(f.d).padStart(2, '0')}` })
  const [date, setDate] = useDraft(ID, first), [half, setHalf] = useDraft(`${ID}:start`, 32), [long, setLong] = useDraft<(typeof LONG)[number][0]>(`${ID}:long`, '60')
  const [from, setFrom] = useSaved('work-from', 9), [until, setUntil] = useSaved('work-to', 18)
  const list = [here, ...my.places.filter((p) => !sameCity(p, here))], d = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date)
  const midnight = d ? wallToMs({ y: +d[1], mo: +d[2], d: +d[3], h: 0, mi: 0 }, here.zone).ms : null
  const start = midnight === null ? 0 : midnight + half * 1800_000, end = start + Number(long) * 60_000
  const kind = (ms: number, zone: string) => { const f = fields(ms, zone), h = f.h + f.mi / 60; return h >= from && h < until ? 'work' : h >= from - 2 && h < until + 4 ? 'edge' : 'sleep' }
  const zones = list.map((p) => p.zone).join()
  // The starts at which most people are at work, and nobody is asleep if that can be had
  const best = useMemo(() => {
    if (midnight === null) return []
    const all = zones.split(','), score = Array.from({ length: 48 }, (_, i) => { let n = 0; for (const z of all) { const a = midnight + i * 1800_000, ends = a + Number(long) * 60_000 - 1, k = [a, ends].map((ms) => kind(ms, z)); n += k.includes('sleep') ? -3 : k.includes('edge') ? 1 : 3 } return { i, n } }).sort((a, b) => b.n - a.n)
    const out: number[] = []
    for (const s of score) if (out.length < 3 && out.every((x) => Math.abs(x - s.i) > 2)) out.push(s.i)
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `kind` depends on from and until only
  }, [midnight, zones, long, from, until])
  const text = midnight === null ? '' : list.map((p) => { const s = shiftText(dayShift(start, p.zone, here.zone)); return `${p.city}: ${clock(start, p.zone, my.twelve)} to ${clock(end, p.zone, my.twelve)}, ${dayIn(start, p.zone)}${s ? ` (${s})` : ''}` }).join('\n')
  const SAY = { work: 'At work', edge: 'Early or late', sleep: 'Probably asleep' }
  return (
    <ToolPage id={ID}>
      <Options>
        <label className="choice"><span>Date</span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label><Choice label="Length" value={long} options={LONG} onChange={setLong} />
        <Choice label="Work from" value={String(from)} options={HOURS.slice(0, 18)} onChange={(v) => { setFrom(Number(v)); if (until <= Number(v)) setUntil(Math.min(23, Number(v) + 8)) }} /><Choice label="to" value={String(until)} options={HOURS.slice(from + 1)} onChange={(v) => setUntil(Number(v))} /><Tick label="12-hour clock" checked={my.twelve} onChange={my.setTwelve} />
      </Options>
      {midnight === null ? <p className="pane-empty">Choose a date.</p> : <>
        <section className="card" aria-label="Plan">
          <Slider label={`Start, in ${here.city}`} value={half} min={0} max={47} onChange={setHalf} format={(v) => clock(midnight + v * 1800_000, here.zone, my.twelve)} />
          <div className="inline wrap"><span className="muted">Best starts:</span>{best.map((i) => <Button key={i} size="sm" variant={i === half ? 'primary' : 'secondary'} onClick={() => setHalf(i)}>{clock(midnight + i * 1800_000, here.zone, my.twelve)}</Button>)}</div>
          <ul className="plan">{list.map((p) => { const k = [kind(start, p.zone), kind(end - 1, p.zone)], worst = k.includes('sleep') ? 'sleep' : k.includes('edge') ? 'edge' : 'work', shift = shiftText(dayShift(start, p.zone, here.zone)); return (
            <li key={p.id}>
              <div className="plan-who"><b>{placeName(p)}</b><span className="muted">{shortName(start, p.zone)}</span></div>
              <div className="plan-strip" aria-hidden="true">{Array.from({ length: 24 }, (_, h) => { const ms = midnight + h * 3600_000, f = fields(ms, p.zone), on = ms < end && ms + 3600_000 > start; return <button key={h} type="button" tabIndex={-1} className={`is-${kind(ms, p.zone)}${on ? ' is-on' : ''}${f.h === 0 ? ' is-new' : ''}`} onClick={() => setHalf(h * 2)}>{my.twelve ? f.h % 12 || 12 : f.h}</button> })}</div>
              <div className={`plan-when is-${worst}`}><b>{clock(start, p.zone, my.twelve)}</b><span className="muted">{SAY[worst]}{shift && `, ${shift}`}</span></div>
              {sameCity(p, here) ? <span className="plan-gap" /> : <IconButton label={`Remove ${p.city}`} icon={I.X} size={14} onClick={() => my.remove(p)} />}
            </li>) })}</ul>
          <p className="plan-key muted"><span className="is-work">At work</span><span className="is-edge">Early or late</span><span className="is-sleep">Probably asleep</span></p>
          <PlacePicker clear label="Add a place" onPick={my.add} />
        </section>
        <section className="card" aria-label="To send"><div className="card-head"><h2>To send</h2><Button size="sm" variant="primary" icon={I.Copy} onClick={() => void copy(text)}>Copy</Button></div><pre className="plain" tabIndex={0} aria-label="Times to send">{text}</pre></section>
      </>}
    </ToolPage>
  )
}
