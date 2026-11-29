import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../AppContext'
import { InteractiveChart, type Series } from '../components/Chart'
import { Icon } from '../components/Icons'
import { Kpi } from '../components/Kpis'
import { Carousel } from '../components/Satellite'
import { Spinner } from '../components/ui'
import { addDays, getHistory } from '../data/climate'
import { SOY_ZONES } from '../data/municipios'
import { aggregate, computeKpis, VAR_META, type Gran, type Thresholds, type Variable } from '../lib/stats'
import { trainSoilModel, type MlResult } from '../lib/ml'
import type { DailyWx } from '../types'
import { TestCase } from './TestCase'

type Tab = 'lote' | 'ia' | 'campana'
interface Loc {
  key: string
  name: string
  lat: number
  lon: number
}

const RANGES = [30, 90, 180, 365]
const fmtDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('es-BO', { day: 'numeric', month: 'short' })

function Seg<T extends string | number>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { v: T; l: string }[]; label: string }) {
  return (
    <div className="seg-mini" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.v)} role="radio" aria-checked={value === o.v} className={value === o.v ? 'on' : ''} onClick={() => onChange(o.v)}>
          {o.l}
        </button>
      ))}
    </div>
  )
}

function Sec({ icon, title, note }: { icon: string; title: string; note?: string }) {
  return (
    <div className="sec">
      <span className="sec-ic">
        <Icon name={icon} size={15} />
      </span>
      <h3>{title}</h3>
      {note && <small>{note}</small>}
    </div>
  )
}

export function Analytics() {
  const { fields, munis, profile } = useApp()
  const [tab, setTab] = useState<Tab>('lote')

  const locs = useMemo<Loc[]>(() => {
    const f = fields.map((x) => ({ key: x.id, name: x.name, lat: x.lat, lon: x.lon }))
    if (f.length) return f
    return SOY_ZONES.map((z) => munis.find((m) => m.properties.municipio === z))
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .map((m) => ({ key: m.properties.municipio, name: m.properties.municipio, lat: m.properties.lat, lon: m.properties.lon }))
  }, [fields, munis])

  const [locKey, setLocKey] = useState<string | null>(null)
  const loc = locs.find((l) => l.key === locKey) ?? locs[0] ?? null

  return (
    <div className="screen">
      <header className="page-head">
        <span className="eyebrow">Analítica</span>
        <h1>Tus datos, a tu manera</h1>
        <p className="muted">Mueve los controles y mira cómo cambian los indicadores. Datos reales de la NASA.</p>
      </header>

      <Seg
        value={tab}
        onChange={setTab}
        label="Sección"
        options={[
          { v: 'lote', l: 'Mi lote' },
          { v: 'ia', l: 'Modelo de IA' },
          { v: 'campana', l: 'Campaña 23-24' },
        ]}
      />

      {tab !== 'campana' && loc && (
        <div className="chips scroll-x" role="tablist" aria-label="Lote o zona">
          {locs.map((l) => (
            <button key={l.key} role="tab" aria-selected={l.key === loc.key} className={`pill ${l.key === loc.key ? 'on' : ''}`} onClick={() => setLocKey(l.key)}>
              {l.name}
            </button>
          ))}
        </div>
      )}

      {tab === 'lote' && loc && <Dashboard key={loc.key} loc={loc} />}
      {tab === 'ia' && loc && <MlPanel key={loc.key} loc={loc} role={profile?.role} />}
      {tab === 'campana' && (
        <div className="nested">
          <TestCase />
        </div>
      )}
      {tab !== 'campana' && !loc && <p className="notice">Registra un lote para ver su analítica.</p>}
    </div>
  )
}

// ------------------------------------------------------------------ Dashboard dinámico
function Dashboard({ loc }: { loc: Loc }) {
  const [hist, setHist] = useState<DailyWx[] | null>(null)
  const [err, setErr] = useState(false)
  const [variable, setVariable] = useState<Variable>('rain')
  const [range, setRange] = useState(90)
  const [gran, setGran] = useState<Gran>('semana')
  const [compare, setCompare] = useState(true)
  const [th, setTh] = useState<Thresholds>({ dry: 1, heat: 38, soilLow: 40 })
  const [detail, setDetail] = useState<'dry' | 'heat' | 'soil' | null>(null)

  useEffect(() => {
    let alive = true
    getHistory(loc.lat, loc.lon, 760)
      .then((h) => alive && setHist(h))
      .catch(() => alive && setErr(true))
    return () => {
      alive = false
    }
  }, [loc.lat, loc.lon])

  const cur = useMemo(() => (hist ? hist.slice(-range) : []), [hist, range])
  const prev = useMemo(() => {
    if (!hist || !cur.length) return null
    const a = addDays(cur[0].date, -365)
    const b = addDays(cur[cur.length - 1].date, -365)
    const p = hist.filter((d) => d.date >= a && d.date <= b)
    return p.length > range * 0.6 ? p : null
  }, [hist, cur, range])

  const kpi = useMemo(() => (cur.length ? computeKpis(cur, prev, th, variable) : null), [cur, prev, th, variable])

  const series = useMemo<Series[]>(() => {
    const type = variable === 'rain' ? 'bar' : 'line'
    const base: Series[] = [{ name: 'Ahora', color: variable === 'rain' ? '#3f8fe0' : variable === 'tmax' ? '#f0883e' : '#2fa66a', points: aggregate(cur, variable, gran), type }]
    if (compare && prev) {
      const pp = aggregate(prev, variable, gran)
      const cp = base[0].points
      base.push({ name: 'Año anterior', color: '#9aa8a0', type: 'line', dashed: true, points: cp.map((p, i) => ({ ...p, value: pp[i]?.value ?? null })) })
    }
    return base
  }, [cur, prev, variable, gran, compare])

  const threshold = variable === 'tmax' ? { value: th.heat, label: `Estrés ${th.heat} °C` } : variable === 'soil' ? { value: th.soilLow, label: `Seco < ${th.soilLow} %` } : gran === 'dia' ? { value: th.dry, label: `Día seco < ${th.dry} mm` } : undefined

  const insight = useMemo(() => {
    if (!kpi) return ''
    const parts: string[] = []
    if (kpi.rainPrev !== null && kpi.rainPrev > 5) {
      const d = ((kpi.rainTotal - kpi.rainPrev) / kpi.rainPrev) * 100
      parts.push(`En los últimos ${range} días llovió ${Math.abs(d).toFixed(0)} % ${d < 0 ? 'menos' : 'más'} que en el mismo periodo del año anterior (${kpi.rainTotal.toFixed(0)} mm frente a ${kpi.rainPrev.toFixed(0)} mm).`)
    } else parts.push(`En los últimos ${range} días cayeron ${kpi.rainTotal.toFixed(0)} mm.`)
    if (kpi.dryStreak.len >= 7) parts.push(`La racha seca más larga fue de ${kpi.dryStreak.len} días (${fmtDate(kpi.dryStreak.start)} al ${fmtDate(kpi.dryStreak.end)}).`)
    if (kpi.heatDays > 0) parts.push(`Hubo ${kpi.heatDays} día(s) con ${th.heat} °C o más.`)
    return parts.join(' ')
  }, [kpi, range, th.heat])

  if (err) return <p className="notice">No se pudo cargar el historial de la NASA. Revisa tu conexión.</p>
  if (!hist || !kpi) return <Spinner label="Cargando 2 años de datos de la NASA…" />

  const events = {
    rain: [...cur].sort((a, b) => b.rain - a.rain).slice(0, 3),
    hot: [...cur].sort((a, b) => b.tmax - a.tmax)[0],
  }
  const detailRows =
    detail === 'dry' ? cur.filter((d) => d.rain < th.dry).map((d) => ({ date: d.date, v: `${d.rain.toFixed(1)} mm` }))
    : detail === 'heat' ? cur.filter((d) => d.tmax >= th.heat).map((d) => ({ date: d.date, v: `${d.tmax.toFixed(1)} °C` }))
    : detail === 'soil' ? cur.filter((d) => d.soil !== null && d.soil * 100 < th.soilLow).map((d) => ({ date: d.date, v: `${(d.soil! * 100).toFixed(0)} %` }))
    : []

  const delta = kpi.rainPrev && kpi.rainPrev > 5 ? ((kpi.rainTotal - kpi.rainPrev) / kpi.rainPrev) * 100 : null

  return (
    <>
      <section className="card controls">
        <div className="ctl">
          <small>Qué mirar</small>
          <Seg value={variable} onChange={setVariable} label="Variable" options={(Object.keys(VAR_META) as Variable[]).map((v) => ({ v, l: VAR_META[v].short }))} />
        </div>
        <div className="ctl">
          <small>Periodo</small>
          <Seg value={range} onChange={setRange} label="Periodo" options={RANGES.map((r) => ({ v: r, l: r === 365 ? '1 año' : `${r} d` }))} />
        </div>
        <div className="ctl">
          <small>Agrupar por</small>
          <Seg value={gran} onChange={setGran} label="Agrupación" options={[{ v: 'dia', l: 'Día' }, { v: 'semana', l: 'Semana' }, { v: 'mes', l: 'Mes' }]} />
        </div>
        <label className="check-row">
          <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} />
          <span>Comparar con el año anterior</span>
        </label>
      </section>

      <Sec icon="grid" title="Indicadores" note="Toca uno para ver los días" />
      <Carousel label="Indicadores">
        <div className="kpi-car-item"><Kpi label="Lluvia total" value={`${kpi.rainTotal.toFixed(0)} mm`} sub={delta === null ? `${kpi.n} días` : `${delta >= 0 ? '+' : ''}${delta.toFixed(0)} % vs año anterior`} tone={delta === null ? undefined : delta < -20 ? 'red' : delta < 0 ? 'yellow' : 'green'} /></div>
        <button className="kpi-btn" onClick={() => setDetail('dry')}><Kpi label={`Días secos (< ${th.dry} mm)`} value={String(kpi.dryDays)} sub={`racha máx. ${kpi.dryStreak.len} d`} tone={kpi.dryStreak.len >= 14 ? 'red' : kpi.dryStreak.len >= 7 ? 'yellow' : 'green'} /></button>
        <button className="kpi-btn" onClick={() => setDetail('heat')}><Kpi label={`Días ≥ ${th.heat} °C`} value={String(kpi.heatDays)} sub={`P90: ${kpi.tmaxP90.toFixed(1)} °C`} tone={kpi.heatDays > 5 ? 'red' : kpi.heatDays > 0 ? 'yellow' : 'green'} /></button>
        <button className="kpi-btn" onClick={() => setDetail('soil')}><Kpi label={`Suelo seco (< ${th.soilLow} %)`} value={`${kpi.soilLowDays} d`} sub={`de ${kpi.soilKnown} con dato`} tone={kpi.soilKnown && kpi.soilLowDays / kpi.soilKnown > 0.4 ? 'red' : kpi.soilLowDays ? 'yellow' : 'green'} /></button>
        <div className="kpi-car-item"><Kpi label="Temp. máx. media" value={`${kpi.tmaxMean.toFixed(1)} °C`} /></div>
        {kpi.trend && <div className="kpi-car-item"><Kpi label={`Tendencia: ${VAR_META[variable].short}`} value={`${kpi.trend.perMonth >= 0 ? '+' : ''}${kpi.trend.perMonth.toFixed(1)}`} sub={`${VAR_META[variable].unit} por mes`} /></div>}
      </Carousel>

      <Sec icon="chart" title={`${VAR_META[variable].label} (${VAR_META[variable].unit})`} />
      <section className="card">
        <InteractiveChart series={series} unit={VAR_META[variable].unit} threshold={threshold} />
        <div className="legend">
          {series.map((s) => (
            <span key={s.name}>
              <i style={{ background: s.color }} /> {s.name}
            </span>
          ))}
        </div>
        {insight && <p className="insight"><Icon name="info" size={14} /> {insight}</p>}
      </section>

      <Sec icon="target" title="Ajusta los umbrales" />
      <section className="card sliders">
        <label>
          <span>Día seco: lluvia menor a <b>{th.dry} mm</b></span>
          <input type="range" min={0.5} max={10} step={0.5} value={th.dry} onChange={(e) => setTh({ ...th, dry: Number(e.target.value) })} />
        </label>
        <label>
          <span>Estrés por calor desde <b>{th.heat} °C</b></span>
          <input type="range" min={32} max={42} step={1} value={th.heat} onChange={(e) => setTh({ ...th, heat: Number(e.target.value) })} />
        </label>
        <label>
          <span>Suelo seco bajo <b>{th.soilLow} %</b> de agua en raíces</span>
          <input type="range" min={20} max={70} step={5} value={th.soilLow} onChange={(e) => setTh({ ...th, soilLow: Number(e.target.value) })} />
        </label>
        <small className="muted">Los indicadores y el gráfico se recalculan al instante.</small>
      </section>

      <Sec icon="list" title="Eventos destacados" />
      <div className="stack-sm">
        {events.rain.map((d, i) => (
          <div className="card ev" key={d.date}>
            <span className="ic-sq ic-na"><Icon name="rain" size={16} /></span>
            <span className="grow"><b>{i === 0 ? 'Mayor lluvia' : `Lluvia fuerte ${i + 1}`}</b><small>{fmtDate(d.date)}</small></span>
            <b>{d.rain.toFixed(0)} mm</b>
          </div>
        ))}
        {events.hot && (
          <div className="card ev">
            <span className="ic-sq ic-na"><Icon name="sun" size={16} /></span>
            <span className="grow"><b>Día más caluroso</b><small>{fmtDate(events.hot.date)}</small></span>
            <b>{events.hot.tmax.toFixed(1)} °C</b>
          </div>
        )}
      </div>
      <p className="muted small center src">Fuente: NASA POWER (observado, con 2-3 días de retraso). Estadísticas calculadas en tu dispositivo.</p>

      {detail && (
        <div className="sheet-back" onClick={() => setDetail(null)} role="dialog" aria-modal="true">
          <div className="sheet help" onClick={(e) => e.stopPropagation()}>
            <div className="between">
              <h3>{detail === 'dry' ? 'Días secos' : detail === 'heat' ? 'Días de estrés por calor' : 'Días con suelo seco'} ({detailRows.length})</h3>
              <button className="round-btn sm" onClick={() => setDetail(null)} aria-label="Cerrar">×</button>
            </div>
            <div className="day-grid">
              {detailRows.slice(-60).map((r) => (
                <span key={r.date}><b>{fmtDate(r.date)}</b> {r.v}</span>
              ))}
              {detailRows.length === 0 && <p className="muted small">Ningún día supera el umbral en este periodo.</p>}
            </div>
            {detailRows.length > 60 && <small className="muted">Se muestran los 60 más recientes.</small>}
          </div>
        </div>
      )}
    </>
  )
}

// ------------------------------------------------------------------ Modelo de IA (TensorFlow.js)
function MlPanel({ loc, role }: { loc: Loc; role?: string }) {
  const [state, setState] = useState<'idle' | 'loading' | 'training' | 'done' | 'error'>('idle')
  const [prog, setProg] = useState({ e: 0, t: 60, loss: 0 })
  const [res, setRes] = useState<MlResult | null>(null)
  const [msg, setMsg] = useState('')

  const run = async () => {
    setState('loading')
    setRes(null)
    try {
      const h = await getHistory(loc.lat, loc.lon, 1095)
      setState('training')
      const r = await trainSoilModel(h, (e, t, loss) => setProg({ e, t, loss }))
      setRes(r)
      setState('done')
    } catch (e) {
      setMsg((e as Error).message)
      setState('error')
    }
  }

  const real: Series = { name: 'Real', color: '#2fa66a', type: 'line', points: res?.test.map((t) => ({ date: t.date, label: fmtDate(t.date), value: t.real })) ?? [] }
  const pred: Series = { name: 'Modelo', color: '#1a73e8', type: 'line', dashed: true, points: res?.test.map((t) => ({ date: t.date, label: fmtDate(t.date), value: t.pred })) ?? [] }

  return (
    <>
      <section className="card ai-card">
        <div className="between">
          <h3><Icon name="spark" size={15} /> Modelo en tu navegador</h3>
          <span className="ai-badge tf">TensorFlow.js</span>
        </div>
        <p className="muted small">
          Una red neuronal aprende de 3 años de datos de la NASA de <b>{loc.name}</b> y estima cuánta agua habrá en las raíces dentro de 1, 2 y 3 días. Se entrena aquí, en tu dispositivo: tus datos no salen de él.
        </p>
        <button className="btn btn-primary btn-sm" disabled={state === 'loading' || state === 'training'} onClick={run}>
          {state === 'idle' || state === 'error' ? 'Entrenar el modelo' : state === 'done' ? 'Entrenar de nuevo' : 'Entrenando…'}
        </button>
        {(state === 'loading' || state === 'training') && (
          <div>
            <div className="bar"><i style={{ width: `${state === 'loading' ? 5 : (prog.e / prog.t) * 100}%` }} /></div>
            <small className="muted">{state === 'loading' ? 'Descargando 3 años de datos…' : `Época ${prog.e} de ${prog.t} · error de entrenamiento ${prog.loss.toFixed(4)}`}</small>
          </div>
        )}
        {state === 'error' && <p className="notice small">{msg}</p>}
      </section>

      {res && (
        <>
          <Sec icon="cloud" title="Agua en las raíces prevista" />
          <Carousel label="Pronóstico del modelo">
            <div className="fday now"><small>Hoy</small><b>{res.lastSoil.toFixed(0)}%</b><span className="fday-rain">observado</span></div>
            {res.forecast.map((f) => (
              <div className="fday" key={f.day}><small>+{f.day} d</small><b>{f.soil.toFixed(0)}%</b><span className="fday-rain">modelo</span></div>
            ))}
          </Carousel>

          <Sec icon="chart" title="¿Funciona mejor que no usar IA?" />
          <section className="card">
            <div className={`verdict ${res.beatsBaseline ? 'ok' : 'no'}`}>
              <Icon name={res.beatsBaseline ? 'check' : 'alert'} size={18} />
              <span>
                {res.beatsBaseline
                  ? `Sí, en promedio: el modelo se equivoca ${res.improvementVsPersistence.toFixed(0)} % menos que suponer que será igual que hoy${(() => { const w = res.mae.model.map((m, i) => (m < res.mae.persistence[i] ? i + 1 : 0)).filter(Boolean); return w.length && w.length < 3 ? `; gana a ${w.map((d) => '+' + d + ' d').join(' y ')}` : '' })()}.`
                  : 'En este lote el modelo no supera a las referencias sin IA. Úsalo solo como apoyo y confía más en las reglas.'}
              </span>
            </div>
            <table className="mae">
              <thead><tr><th>Error medio (puntos de %)</th><th>+1 d</th><th>+2 d</th><th>+3 d</th></tr></thead>
              <tbody>
                <tr className="hl"><td>Modelo TensorFlow.js</td>{res.mae.model.map((v, i) => <td key={i}>{v}</td>)}</tr>
                <tr><td>Sin IA: igual que hoy</td>{res.mae.persistence.map((v, i) => <td key={i}>{v}</td>)}</tr>
                <tr><td>Sin IA: promedio histórico</td>{res.mae.climatology.map((v, i) => <td key={i}>{v}</td>)}</tr>
              </tbody>
            </table>
            <small className="muted">Menor es mejor. Probado con los {res.n.test} días más recientes, que el modelo no vio al entrenar ({res.n.train} días de entrenamiento).</small>
          </section>

          <Sec icon="eye" title="Real contra modelo (a 3 días)" />
          <section className="card">
            <InteractiveChart series={[real, pred]} unit="%" />
            <div className="legend"><span><i style={{ background: real.color }} /> Real</span><span><i style={{ background: pred.color }} /> Modelo</span></div>
          </section>
          <p className="muted small center src">
            Entrenado en {res.seconds} s con TensorFlow.js ({res.backend}). Estima la humedad de raíces (NASA GWETROOT); no es un pronóstico del tiempo. {role === 'productor' ? 'Consulta a tu técnico antes de decidir.' : 'Apoyo a la decisión: valida con un técnico.'}
          </p>
        </>
      )}
    </>
  )
}
