import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../AppContext'
import { Chip, Dot, Spinner } from '../components/ui'
import { Icon } from '../components/Icons'
import { getCampaign } from '../data/climate'
import { evaluate, levelName } from '../data/rules'
import type { DailyWx, Evaluation, Level } from '../types'

const COL: Record<Level, string> = { green: '#2fa66a', yellow: '#f5b63d', red: '#e5484d', na: '#d5ddd7' }
const fmt = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('es-BO', { day: 'numeric', month: 'short' })

export function TestCase() {
  const { munis } = useApp()
  const muni = munis.find((m) => m.properties.municipio === 'San Julián')
  const [days, setDays] = useState<DailyWx[] | null>(null)
  const [err, setErr] = useState(false)
  const [sowing, setSowing] = useState('2023-11-15')
  const [pos, setPos] = useState(0)

  useEffect(() => {
    if (!muni) return
    getCampaign(muni.properties.lat, muni.properties.lon, '2023-10-01', '2024-04-30')
      .then((d) => {
        setDays(d)
        const i = d.findIndex((x) => x.date >= '2024-01-20')
        setPos(i > 0 ? i : Math.floor(d.length / 2))
      })
      .catch(() => setErr(true))
  }, [muni])

  const evals = useMemo<Evaluation[] | null>(() => (days ? days.map((_, i) => evaluate(days, i, sowing)) : null), [days, sowing])

  const summary = useMemo(() => {
    if (!days || !evals) return null
    const redDef = evals.map((e, i) => ({ i, lv: e.alerts[0].level })).filter((x) => x.lv === 'red')
    const first = redDef[0]
    let longest = 0
    let cur = 0
    for (const d of days) {
      cur = d.rain < 1 ? cur + 1 : 0
      longest = Math.max(longest, cur)
    }
    return {
      total: days.reduce((s, d) => s + d.rain, 0),
      redDays: redDef.length,
      first: first ? days[first.i].date : null,
      longest,
    }
  }, [days, evals])

  if (err) return <div className="screen"><p className="notice">No se pudo cargar el histórico de NASA POWER. Revisa tu conexión.</p></div>
  if (!days || !evals || !summary) return <div className="screen"><Spinner label="Reconstruyendo la campaña 2023-2024 con NASA POWER…" /></div>

  const e = evals[pos]
  const d = days[pos]
  const w = 320
  const bw = w / days.length
  const maxRain = Math.max(30, ...days.map((x) => x.rain))

  return (
    <div className="screen">
      <header className="page-head">
        <span className="eyebrow">Caso de prueba</span>
        <h1>Campaña de verano 2023-2024</h1>
        <p className="muted">San Julián · soja. Reproducimos qué habría marcado la herramienta día a día.</p>
      </header>

      <section className="evidence">
        <div>
          <b>−36,5 %</b>
          <small>rendimiento de soja de verano (CAO)</small>
        </div>
        <div>
          <b>135 mil ha</b>
          <small>afectadas por sequía, jul. 2024</small>
        </div>
      </section>

      <section className="card">
        <label className="field">
          <span>Fecha de siembra supuesta</span>
          <input type="date" value={sowing} min="2023-10-15" max="2024-01-15" onChange={(ev) => setSowing(ev.target.value)} />
        </label>
        <div className="season">
          <svg viewBox={`0 0 ${w} 96`} className="chart" role="img" aria-label="Lluvia diaria y semáforo de riesgo hídrico de la campaña">
            {days.map((x, i) => (
              <rect key={x.date} x={i * bw} y={60 - (x.rain / maxRain) * 56} width={Math.max(bw - 0.4, 0.8)} height={(x.rain / maxRain) * 56} fill="#3f8fe0" />
            ))}
            {evals.map((x, i) => (
              <rect key={i} x={i * bw} y={68} width={Math.max(bw, 1)} height={10} fill={COL[x.alerts[0].level]} />
            ))}
            <line x1={pos * bw + bw / 2} x2={pos * bw + bw / 2} y1={0} y2={82} stroke="#0b4a2c" strokeWidth="1.6" />
            <circle cx={pos * bw + bw / 2} cy={4} r="3.5" fill="#0b4a2c" />
            <text x="0" y="94" fontSize="9" fill="#7a8a80">{fmt(days[0].date)}</text>
            <text x={w} y="94" fontSize="9" fill="#7a8a80" textAnchor="end">{fmt(days[days.length - 1].date)}</text>
          </svg>
          <input
            type="range"
            min={0}
            max={days.length - 1}
            value={pos}
            onChange={(ev) => setPos(Number(ev.target.value))}
            className="slider"
            aria-label="Día de la campaña"
          />
          <div className="legend">
            <span><i style={{ background: '#3f8fe0' }} /> Lluvia diaria</span>
            <span><i style={{ background: COL.green }} /> <i style={{ background: COL.yellow }} /> <i style={{ background: COL.red }} /> Déficit hídrico</span>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="between">
          <h3>{fmt(d.date)}</h3>
          <Chip level={e.overall}>{levelName[e.overall]}</Chip>
        </div>
        <p className="muted small">
          {e.stage ? `${e.stage.name} · día ${e.das} desde la siembra` : e.das !== undefined && e.das < 0 ? `Faltan ${-e.das} días para la siembra` : ''} · lluvia del día {d.rain.toFixed(1)} mm · máx. {d.tmax.toFixed(0)} °C
        </p>
        <div className="stack-sm">
          {[...e.alerts.filter((a) => a.level !== 'na'), ...e.decisions.filter((x) => x.level !== 'na')].map((x) => (
            <div key={x.label} className="alert-row">
              <Dot level={x.level} />
              <div>
                <b>{x.label}</b>
                <small>{'headline' in x ? x.headline : x.text}</small>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h3>Lo que muestra la reconstrucción</h3>
        <ul className="why">
          <li>
            Lluvia total registrada en la campaña: <b>{summary.total.toFixed(0)} mm</b>; racha seca más larga: <b>{summary.longest} días</b>.
          </li>
          <li>
            Días con alerta roja de déficit hídrico: <b>{summary.redDays}</b>
            {summary.first && (
              <>
                ; la primera el <b>{fmt(summary.first)}</b>
              </>
            )}
            .
          </li>
        </ul>
        <p className="notice small">
          <Icon name="alert" size={15} /> Supuestos: la fecha de siembra es hipotética, el pronóstico de 7 días se toma igual a lo observado y los umbrales son orientativos. Mostramos cuándo habría saltado la alerta; no probamos cuánto rendimiento se habría salvado.
        </p>
      </section>
    </div>
  )
}
