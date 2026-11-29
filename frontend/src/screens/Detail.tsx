import { useMemo, useState } from 'react'
import { useApp } from '../AppContext'
import { evaluate, levelName } from '../data/rules'
import { Icon } from '../components/Icons'
import { ChartLegend, Dot, RainChart, Spinner, TopBar, useWeather } from '../components/ui'
import { localISO } from '../data/climate'
import type { Decision, LogType } from '../types'
import { usePlace } from './Home'

const LOG_TYPE: Record<Decision['id'], { type: LogType; verb: string }> = {
  sembrar: { type: 'siembra', verb: 'Registrar siembra' },
  aplicar: { type: 'aplicacion', verb: 'Registrar aplicación' },
  cosechar: { type: 'cosecha', verb: 'Registrar cosecha' },
}

export function Detail({ activeId, decisionId, onBack }: { activeId: string | null; decisionId: Decision['id']; onBack: () => void }) {
  const place = usePlace(activeId)
  const { addLog } = useApp()
  const { data: wx, loading } = useWeather(place?.lat, place?.lon)
  const ev = useMemo(() => (wx ? evaluate(wx.daily, wx.todayIdx, place?.field?.sowingDate) : null), [wx, place])
  const [note, setNote] = useState('')
  const [open, setOpen] = useState(false)

  const d = ev?.decisions.find((x) => x.id === decisionId)
  const slice = wx ? wx.daily.slice(Math.max(0, wx.todayIdx - 6), wx.todayIdx + 8) : []
  const todayIdx = wx ? Math.min(6, wx.todayIdx) : 0

  return (
    <div className="screen overlay-screen">
      <TopBar title={d?.label ?? 'Decisión'} onBack={onBack} />
      {loading || !d || !ev || !wx ? (
        <Spinner />
      ) : (
        <>
          <section className={`signal signal-${d.level}`}>
            <div className="signal-ic">
              <Icon name={d.level === 'green' ? 'check' : d.level === 'na' ? 'cal' : 'alert'} size={26} />
            </div>
            <div>
              <span className="eyebrow">
                {place?.name} · {levelName[d.level]}
              </span>
              <p>{d.headline}</p>
            </div>
          </section>

          <section className="card">
            <h3>¿Por qué?</h3>
            <ul className="why">
              {d.why.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
            <p className="tip">
              <Icon name="leaf" size={16} /> {d.tip}
            </p>
          </section>

          <section className="card">
            <div className="between">
              <h3>Lluvia y temperatura</h3>
              <span className="muted small">7 d pasados · 7 d previstos</span>
            </div>
            <RainChart days={slice} todayIdx={todayIdx} />
            <ChartLegend />
          </section>

          <section className="card">
            <h3>Riesgos que se vigilan</h3>
            <div className="stack-sm">
              {ev.alerts.map((a) => (
                <div key={a.id} className="alert-row">
                  <Dot level={a.level} />
                  <div>
                    <b>{a.label}</b>
                    <small>{a.text}</small>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <button className="btn btn-primary" onClick={() => setOpen(true)}>
            {LOG_TYPE[d.id].verb}
          </button>
          <p className="muted small center src">
            Fuente: lluvia observada NASA POWER; pronóstico Open-Meteo. Apoyo a la decisión: valida siempre con tu técnico.
          </p>

          {open && (
            <div className="sheet-back" onClick={() => setOpen(false)}>
              <div className="sheet" onClick={(e) => e.stopPropagation()}>
                <h3>{LOG_TYPE[d.id].verb}</h3>
                <p className="muted small">Se guarda con la fecha de hoy y el clima del día, para aprender de cada campaña.</p>
                <label className="field">
                  <span>Detalle (opcional)</span>
                  <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej.: herbicida, 2 L/ha, lote norte" />
                </label>
                <button
                  className="btn btn-primary"
                  onClick={async () => {
                    const t = wx.daily[wx.todayIdx]
                    await addLog({
                      fieldId: place?.field?.id,
                      type: LOG_TYPE[d.id].type,
                      date: localISO(new Date()),
                      text: `${note || LOG_TYPE[d.id].verb} · ${d.headline} (lluvia 7 d: ${ev.metrics.rain7.toFixed(0)} mm, máx. hoy ${t.tmax.toFixed(0)} °C)`,
                    })
                    setNote('')
                    setOpen(false)
                  }}
                >
                  Guardar
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
