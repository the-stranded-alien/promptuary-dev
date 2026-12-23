import * as I from '@/icons'
import { Options, Tick, ToolPage } from '@/components/kit'
import { PlacePicker, sameCity, useMyPlaces } from '@/components/places'
import { IconButton } from '@/components/ui'
import { useApp } from '@/context/App'
import { aheadText, clock, dayIn, localPlace, shortName } from '@/lib/places'
import { useSaved } from '@/lib/store'
import { fields } from '@/lib/time'
import { useNow } from '@/lib/useNow'

export default function WorldClock() {
  const { toast } = useApp(), my = useMyPlaces(), now = useNow(), here = localPlace()
  const [seconds, setSeconds] = useSaved('clock-seconds', false)
  const list = my.places.filter((p) => !sameCity(p, here))
  return (
    <ToolPage id="world-clock">
      <section className="card clock-here" aria-label="Your time"><div><p className="muted">{here.city}, your time</p><p className="clock-big">{clock(now, here.zone, my.twelve, seconds)}</p></div><p className="muted">{dayIn(now, here.zone)}<br />{shortName(now, here.zone)}</p></section>
      <Options><Tick label="12-hour clock" checked={my.twelve} onChange={my.setTwelve} /><Tick label="Seconds" checked={seconds} onChange={setSeconds} /></Options>
      <ul className="clocks">{list.map((p, i) => { const h = fields(now, p.zone).h, part = h >= 7 && h < 19 ? 'day' : 'night'; return (
        <li key={p.id} className={`clock is-${part}`}>
          <div className="clock-head"><span className="clock-sky">{part === 'day' ? <I.Sun size={18} /> : <I.Moon size={18} />}<span className="sr-only">{part}</span></span><div className="grow"><h2>{p.city}</h2><p className="muted">{p.country}</p></div>
            <IconButton label={`Move ${p.city} earlier`} icon={I.Up} size={14} disabled={!i} onClick={() => my.shift(p, -1)} /><IconButton label={`Move ${p.city} later`} icon={I.ChevronDown} size={14} disabled={i === list.length - 1} onClick={() => my.shift(p, 1)} />
            <IconButton label={`Remove ${p.city}`} icon={I.X} size={14} onClick={() => { const before = my.places; my.remove(p); toast(`${p.city} removed.`, { action: { label: 'Undo', run: () => my.reset(before) } }) }} /></div>
          <p className="clock-time">{clock(now, p.zone, my.twelve, seconds)}</p>
          <p className="muted">{dayIn(now, p.zone)}. {aheadText(now, p.zone, here.zone)}</p>
        </li>) })}</ul>
      <section className="card" aria-label="Add"><PlacePicker clear label="Add a city" onPick={my.add} /></section>
    </ToolPage>
  )
}
