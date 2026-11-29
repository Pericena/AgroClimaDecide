import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../AppContext'
import { getWeather } from '../data/climate'
import { evaluate, levelName } from '../data/rules'
import type { Evaluation, Field, Level } from '../types'
import { Chip, Dot } from './ui'

interface Row {
  field: Field
  ev: Evaluation
}

function useFleet(fields: Field[]) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const key = fields.map((f) => f.id + (f.sowingDate ?? '')).join(',')
  useEffect(() => {
    let alive = true
    Promise.all(
      fields.map((field) =>
        getWeather(field.lat, field.lon)
          .then((w) => ({ field, ev: evaluate(w.daily, w.todayIdx, field.sowingDate) }))
          .catch(() => null),
      ),
    ).then((r) => alive && setRows(r.filter((x): x is Row => x !== null)))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return rows
}

export function Kpi({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: Level }) {
  return (
    <div className={`kpi ${tone ? 'kpi-' + tone : ''}`}>
      <small>{label}</small>
      <b>{value}</b>
      {sub && <span>{sub}</span>}
    </div>
  )
}

/** KPI de la cartera: sirve a productores (sus lotes) y a técnicos (lotes de sus clientes). */
export function FleetKpis({ onPick }: { onPick: (id: string) => void }) {
  const { fields, logs, profile } = useApp()
  const rows = useFleet(fields)

  const k = useMemo(() => {
    if (!rows) return null
    const count = (l: Level) => rows.filter((r) => r.ev.overall === l).length
    const ha = fields.reduce((s, f) => s + (f.areaHa ?? 0), 0)
    const haRisk = rows.filter((r) => r.ev.overall === 'red').reduce((s, r) => s + (r.field.areaHa ?? 0), 0)
    const toHarvest = rows.filter((r) => r.ev.daysToHarvest !== undefined && r.ev.daysToHarvest <= 21 && (r.ev.das ?? 0) >= 0)
    const rain = rows.length ? rows.reduce((s, r) => s + r.ev.metrics.rain7, 0) / rows.length : 0
    return { red: count('red'), yellow: count('yellow'), green: count('green'), ha, haRisk, toHarvest: toHarvest.length, rain }
  }, [rows, fields])

  if (!fields.length) return null
  const isTech = profile?.role === 'tecnico'
  const clients = new Set(fields.map((f) => f.client).filter(Boolean)).size

  return (
    <>
      <div className="section-title">
        <h3>{isTech ? 'Panel del técnico' : 'Mis indicadores'}</h3>
        <span className="muted small">hoy</span>
      </div>
      <div className="carousel kpi-car">
        <Kpi label={isTech ? 'Productores atendidos' : 'Parcelas'} value={String(isTech ? clients || fields.length : fields.length)} sub={`${fields.length} lotes`} />
        <Kpi label="Superficie" value={`${k ? k.ha.toFixed(0) : '—'} ha`} sub={k && k.haRisk ? `${k.haRisk.toFixed(0)} ha en riesgo` : 'sin ha en riesgo'} tone={k && k.haRisk ? 'red' : 'green'} />
        <Kpi label="Lotes en riesgo" value={k ? String(k.red) : '…'} sub={k ? `${k.yellow} en atención` : ''} tone={k && k.red ? 'red' : 'green'} />
        <Kpi label="Lotes favorables" value={k ? String(k.green) : '…'} sub={k ? `de ${rows?.length ?? 0}` : ''} tone="green" />
        <Kpi label="Lluvia 7 d (prom.)" value={k ? `${k.rain.toFixed(0)} mm` : '…'} />
        <Kpi label={k && k.toHarvest ? 'Cosecha ≤ 21 d' : 'Registros'} value={k && k.toHarvest ? String(k.toHarvest) : String(logs.length)} sub={k && k.toHarvest ? 'lotes por cosechar' : 'en campaña'} />
      </div>

      {fields.length > 1 && (
        <>
          <div className="section-title">
            <h3>{isTech ? 'Cartera de lotes' : 'Estado de mis lotes'}</h3>
          </div>
          <div className="stack-sm">
            {(rows ?? [])
              .slice()
              .sort((a, b) => ['green', 'na', 'yellow', 'red'].indexOf(b.ev.overall) - ['green', 'na', 'yellow', 'red'].indexOf(a.ev.overall))
              .map(({ field, ev }) => (
                <button key={field.id} className="card fleet-row" onClick={() => onPick(field.id)}>
                  <Dot level={ev.overall} />
                  <span className="grow">
                    <b>{field.name}</b>
                    <small>
                      {field.municipio}
                      {field.client ? ` · ${field.client}` : ''} · {ev.stage?.name ?? 'sin sembrar'}
                    </small>
                  </span>
                  <Chip level={ev.overall}>{levelName[ev.overall]}</Chip>
                </button>
              ))}
          </div>
        </>
      )}
    </>
  )
}
