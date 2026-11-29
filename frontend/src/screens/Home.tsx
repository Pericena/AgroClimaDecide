import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../AppContext'
import { getZonesRain, wxKind, wxLabel, type ZoneRain } from '../data/climate'
import { SOY_ZONES } from '../data/municipios'
import { evaluate, levelName } from '../data/rules'
import { Icon, WxIcon } from '../components/Icons'
import { Chip, Dot, Spinner, useWeather } from '../components/ui'
import { FleetKpis, Kpi } from '../components/Kpis'
import { Carousel, CropAdviceCard, RotationTimeline, SatelliteCards } from '../components/Satellite'
import { alertText } from '../components/Share'
import { Assistant } from '../components/Assistant'
import { agoText } from '../components/AlertCenter'
import { useAlerts } from '../AlertsContext'
import { buildContext } from '../data/ia'
import { buildReport } from '../lib/report'
import type { Decision, Field, Level } from '../types'

export interface Place {
  name: string
  sub: string
  lat: number
  lon: number
  field?: Field
}

export function usePlace(activeId: string | null): Place | null {
  const { fields, munis, profile } = useApp()
  return useMemo(() => {
    const f = fields.find((x) => x.id === activeId) ?? (activeId === null ? fields[0] : undefined)
    if (f) return { name: f.name, sub: f.municipio, lat: f.lat, lon: f.lon, field: f }
    const target = activeId?.startsWith('muni:') ? activeId.slice(5) : profile?.municipio
    const m = munis.find((x) => x.properties.municipio === target)
    return m ? { name: m.properties.municipio, sub: 'Santa Cruz', lat: m.properties.lat, lon: m.properties.lon } : null
  }, [fields, munis, profile, activeId])
}

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}

const dateLong = () =>
  new Date().toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase())

const decisionIcon = { sembrar: 'seed', aplicar: 'spray', cosechar: 'wheat' } as const

export function Home({
  activeId,
  setActiveId,
  openDetail,
  go,
  onHelp,
  onAlerts,
}: {
  activeId: string | null
  setActiveId: (id: string | null) => void
  openDetail: (d: Decision['id']) => void
  go: (t: 'map' | 'new' | 'notify' | 'test') => void
  onHelp: () => void
  onAlerts: () => void
}) {
  const { unread, lastCheck } = useAlerts()
  const { profile, fields, munis, say } = useApp()
  const [ai, setAi] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const place = usePlace(activeId)
  const muni = munis.find((m) => m.properties.municipio === (place?.field?.municipio ?? place?.name))?.properties
  const { data: wx, loading, error } = useWeather(place?.lat, place?.lon)
  const ev = useMemo(() => (wx ? evaluate(wx.daily, wx.todayIdx, place?.field?.sowingDate) : null), [wx, place])

  if (profile?.role === 'acopio') return <Zones onHelp={onHelp} />

  const first = (profile?.name || '').split(' ')[0]
  return (
    <div className="screen">
      <header className="home-head">
        <div>
          <span className="muted">{greeting()}</span>
          <h1>{first || 'Productor'}</h1>
          <span className="live-pill"><i /> En vivo · {agoText(lastCheck)}</span>
        </div>
        <div className="head-actions">
          <button className="round-btn" aria-label="Ayuda: cómo leer la app" onClick={onHelp}>
            <b aria-hidden>?</b>
          </button>
          <button className="round-btn" aria-label={`Alertas${unread ? `, ${unread} sin leer` : ''}`} onClick={onAlerts}>
            <Icon name="bell" />
            {unread > 0 && <span className="badge-n">{unread > 9 ? '9+' : unread}</span>}
          </button>
        </div>
      </header>

      <div className="chips scroll-x">
        {fields.map((f) => (
          <button key={f.id} className={`pill ${place?.field?.id === f.id ? 'on' : ''}`} onClick={() => setActiveId(f.id)}>
            {f.name}
          </button>
        ))}
        <button className="pill add" onClick={() => go('new')}>
          <Icon name="plus" size={16} /> Lote
        </button>
      </div>

      {!place || (loading && !wx) ? (
        <Spinner label="Consultando NASA POWER y pronóstico…" />
      ) : error && !wx ? (
        <p className="notice">{error}</p>
      ) : wx && ev ? (
        <>
          <section className="weather-card">
            <div className="wc-top">
              <div>
                <span className="wc-loc">
                  <Icon name="pin" size={14} /> {place.name} · {place.sub}
                </span>
                <div className="wc-temp">{Math.round(wx.now.temp)}°</div>
                <div className="wc-cond">{wxLabel(wx.now.code)}</div>
                <div className="wc-date">{dateLong()}</div>
              </div>
              <div className="wc-icon">
                <WxIcon kind={wxKind(wx.now.code)} size={74} />
              </div>
            </div>
            <div className="wc-hours">
              {wx.hours.map((h, i) => (
                <div key={i} className={i === 0 ? 'on' : ''}>
                  <span>{h.label}</span>
                  <WxIcon kind={wxKind(h.code)} size={24} />
                  <b>{Math.round(h.temp)}°</b>
                  <small>{h.pop}%</small>
                </div>
              ))}
            </div>
            {wx.offline && <div className="wc-off">Sin conexión: mostrando datos guardados</div>}
          </section>

          <section id="alertas" className={`signal signal-${ev.overall}`}>
            <div className="signal-ic">
              <Icon name={ev.overall === 'green' ? 'check' : 'alert'} size={26} />
            </div>
            <div>
              <span className="eyebrow">{levelName[ev.overall]}</span>
              <p>{ev.headline}</p>
            </div>
          </section>

          <Sec icon="grid" title="Acciones rápidas" note="Desliza" />
          <Carousel label="Acciones rápidas">
            <button className="qa ai" role="listitem" onClick={() => setAi(true)}>
              <span className="qa-ic"><Icon name="spark" size={22} /></span>
              <span className="lbl">Asistente IA</span>
            </button>
            <button
              className="qa hot"
              role="listitem"
              disabled={pdfBusy}
              onClick={async () => {
                setPdfBusy(true)
                try {
                  await buildReport({ place: place.name, municipio: place.field?.municipio ?? place.sub, sowingDate: place.field?.sowingDate, areaHa: place.field?.areaHa, client: place.field?.client, user: profile?.name ?? '', ev, days: wx.daily, todayIdx: wx.todayIdx, muni })
                  say('Informe PDF descargado')
                } catch {
                  say('No se pudo generar el informe')
                } finally {
                  setPdfBusy(false)
                }
              }}
            >
              <span className="qa-ic"><Icon name="list" size={22} /></span>
              <span className="lbl">{pdfBusy ? 'Generando…' : 'Informe PDF'}</span>
            </button>
            <a className="qa" role="listitem" href={`https://wa.me/?text=${encodeURIComponent(alertText(place.name, place.sub, ev))}`} target="_blank" rel="noopener noreferrer">
              <span className="qa-ic"><Icon name="mail" size={22} /></span>
              <span className="lbl">WhatsApp</span>
            </a>
            <a className="qa" role="listitem" href={`https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${encodeURIComponent(alertText(place.name, place.sub, ev))}`} target="_blank" rel="noopener noreferrer">
              <span className="qa-ic"><Icon name="target" size={22} /></span>
              <span className="lbl">Telegram</span>
            </a>
            <button className="qa" role="listitem" onClick={() => go('notify')}>
              <span className="qa-ic"><Icon name="bell" size={22} /></span>
              <span className="lbl">Avisos</span>
            </button>
            <button className="qa" role="listitem" onClick={() => go('new')}>
              <span className="qa-ic"><Icon name="field" size={22} /></span>
              <span className="lbl">Registrar lote</span>
            </button>
            <button className="qa" role="listitem" onClick={() => go('map')}>
              <span className="qa-ic"><Icon name="map" size={22} /></span>
              <span className="lbl">Mapa</span>
            </button>
            <button className="qa" role="listitem" onClick={() => go('test')}>
              <span className="qa-ic"><Icon name="chart" size={22} /></span>
              <span className="lbl">Caso 23-24</span>
            </button>
            <button className="qa" role="listitem" onClick={onHelp}>
              <span className="qa-ic"><Icon name="info" size={22} /></span>
              <span className="lbl">Ayuda</span>
            </button>
          </Carousel>
          {ai && <Assistant context={buildContext({ name: place.name, sub: place.sub, sowingDate: place.field?.sowingDate }, ev, muni)} role={profile?.role ?? 'productor'} onClose={() => setAi(false)} />}

          {place.field ? (
            <section className="card stage-card">
              <div className="between">
                <div>
                  <span className="eyebrow">Etapa del cultivo</span>
                  <h3>{ev.stage ? ev.stage.name : 'Sin sembrar'}</h3>
                </div>
                {ev.das !== undefined && ev.das >= 0 && <span className="muted small">Día {ev.das}</span>}
              </div>
              {ev.das !== undefined && ev.das >= 0 && (
                <>
                  <div className="bar">
                    <i style={{ width: `${Math.min(100, ((ev.das ?? 0) / 125) * 100)}%` }} />
                  </div>
                  <div className="between small muted">
                    <span>Siembra {place.field.sowingDate}</span>
                    <span>{ev.daysToHarvest === 0 ? 'Cosecha' : `${ev.daysToHarvest} días a cosecha`}</span>
                  </div>
                </>
              )}
            </section>
          ) : (
            <section className="card nudge">
              <p>
                <strong>Registra tu lote</strong> con su fecha de siembra para ver la etapa del cultivo y recomendaciones de aplicación y cosecha.
              </p>
              <button className="btn btn-primary btn-sm" onClick={() => go('new')}>
                Registrar lote
              </button>
            </section>
          )}

          <div className="tiles">
            <Tile icon="drop" label="Suelo" value={ev.metrics.soil !== null ? `${(ev.metrics.soil * 100).toFixed(0)}%` : '—'} level={ev.alerts[0].level} />
            <Tile icon="cal" label="Lluvia 7 d" value={`${ev.metrics.rain7.toFixed(0)} mm`} level={ev.alerts[1].level} />
            <Tile icon="thermo" label="Máx. 3 d" value={`${ev.metrics.tmaxNext3.toFixed(0)}°`} level={ev.alerts[2].level} />
          </div>

          <FleetKpis onPick={(id) => { setActiveId(id); document.querySelector('.content')?.scrollTo({ top: 0, behavior: 'smooth' }) }} />

          <Sec icon="target" title="Qué decidir hoy" note="Desliza" />
          <Carousel label="Decisiones">
            {ev.decisions.map((d) => (
              <button key={d.id} className="dcard" role="listitem" onClick={() => openDetail(d.id)}>
                <span className="dcard-top">
                  <span className={`ic-sq ic-${d.level}`}>
                    <Icon name={decisionIcon[d.id]} size={18} />
                  </span>
                  <Dot level={d.level} />
                </span>
                <b>{d.label}</b>
                <small>{d.headline}</small>
              </button>
            ))}
          </Carousel>

          {muni && (
            <>
              <Sec icon="satellite" title="Qué ven los satélites de la NASA aquí" note="Desliza" />
              <p className="muted small">Combina el historial de fuego del municipio con el calor y la humedad de esta ubicación.</p>
              <SatelliteCards p={muni} tmax={wx.daily[wx.todayIdx]?.tmax ?? null} soilPct={ev.metrics.soil !== null ? ev.metrics.soil * 100 : null} />
              <CropAdviceCard p={muni} tmax={wx.daily[wx.todayIdx]?.tmax ?? null} soilPct={ev.metrics.soil !== null ? ev.metrics.soil * 100 : null} />

              <Sec icon="sprout" title="Qué debe hacer el agricultor en su parcela" />
              <p className="muted small">Secuencia recomendada según los datos satelitales para recuperar la tierra y asegurar la cosecha.</p>
              <RotationTimeline p={muni} />
            </>
          )}
          <p className="muted small center src">
            Lluvia y temperatura observadas: NASA POWER · Pronóstico: Open-Meteo. Reglas orientativas: no reemplazan al técnico.
          </p>
        </>
      ) : null}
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

function Tile({ icon, label, value, level }: { icon: string; label: string; value: string; level: Level }) {
  return (
    <div className="tile">
      <span className="tile-ic">
        <Icon name={icon} size={18} />
      </span>
      <small>{label}</small>
      <b>{value}</b>
      <Dot level={level} />
    </div>
  )
}

/** Vista para acopio y agroindustria: riesgo esperado por zona soyera. */
function Zones({ onHelp }: { onHelp: () => void }) {
  const { munis, profile } = useApp()
  const [zones, setZones] = useState<ZoneRain[] | null>(null)
  const [err, setErr] = useState(false)

  useEffect(() => {
    if (!munis.length) return
    const pts = SOY_ZONES.map((n) => munis.find((m) => m.properties.municipio === n))
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .map((m) => ({ name: m.properties.municipio, lat: m.properties.lat, lon: m.properties.lon }))
    getZonesRain(pts)
      .then(setZones)
      .catch(() => setErr(true))
  }, [munis])

  const levelOf = (z: ZoneRain): Level => {
    const supply = z.rain7 + z.next7
    return supply < 25 ? 'red' : supply < 45 ? 'yellow' : 'green'
  }
  const counts = zones ? { red: zones.filter((z) => levelOf(z) === 'red').length, yellow: zones.filter((z) => levelOf(z) === 'yellow').length } : null

  return (
    <div className="screen">
      <header className="home-head">
        <div>
          <span className="muted">{greeting()}</span>
          <h1>{(profile?.name || 'Acopio').split(' ')[0]}</h1>
        </div>
        <button className="round-btn" aria-label="Ayuda: cómo leer la app" onClick={onHelp}>
          <b aria-hidden>?</b>
        </button>
      </header>
      <section className="weather-card">
        <span className="wc-loc">
          <Icon name="map" size={14} /> Zonas soyeras · Santa Cruz
        </span>
        <h2 className="wc-big">Riesgo esperado por zona</h2>
        <p className="wc-cond">
          Lluvia de los últimos 7 días + pronóstico de los próximos 7 días frente a una necesidad de referencia de ~30 mm/semana.
        </p>
        {counts && (
          <div className="wc-hours" style={{ marginTop: 12 }}>
            <div className="on">
              <b>{counts.red}</b>
              <small>zonas en riesgo</small>
            </div>
            <div>
              <b>{counts.yellow}</b>
              <small>en atención</small>
            </div>
            <div>
              <b>{zones!.length - counts.red - counts.yellow}</b>
              <small>favorables</small>
            </div>
          </div>
        )}
      </section>
      {zones && counts && (
        <div className="carousel kpi-car">
          <Kpi label="Zonas monitoreadas" value={String(zones.length)} sub="soyeras de Santa Cruz" />
          <Kpi label="Zonas favorables" value={`${Math.round(((zones.length - counts.red - counts.yellow) / zones.length) * 100)}%`} tone={counts.red ? 'yellow' : 'green'} />
          <Kpi label="Zonas en riesgo" value={String(counts.red)} sub={`${counts.yellow} en atención`} tone={counts.red ? 'red' : 'green'} />
          <Kpi label="Lluvia 7 d previstos" value={`${(zones.reduce((s, z) => s + z.next7, 0) / zones.length).toFixed(0)} mm`} sub="promedio de zonas" />
          <Kpi label="Zona más seca" value={[...zones].sort((a, b) => a.rain7 + a.next7 - (b.rain7 + b.next7))[0].name} />
          <Kpi label="Máx. 3 d (prom.)" value={`${(zones.reduce((s, z) => s + z.tmaxNext3, 0) / zones.length).toFixed(0)}°`} />
        </div>
      )}
      {!zones && !err && <Spinner label="Consultando zonas…" />}
      {err && <p className="notice">No se pudo obtener el pronóstico de las zonas.</p>}
      <div className="stack-sm">
        {zones
          ?.slice()
          .sort((a, b) => a.rain7 + a.next7 - (b.rain7 + b.next7))
          .map((z) => {
            const lv = levelOf(z)
            return (
              <div className="card zone" key={z.name}>
                <div className="between">
                  <b>{z.name}</b>
                  <Chip level={lv}>{levelName[lv]}</Chip>
                </div>
                <div className="zone-nums">
                  <span>
                    <small>7 d pasados</small>
                    {z.rain7.toFixed(0)} mm
                  </span>
                  <span>
                    <small>7 d previstos</small>
                    {z.next7.toFixed(0)} mm
                  </span>
                  <span>
                    <small>Máx. 3 d</small>
                    {z.tmaxNext3.toFixed(0)}°
                  </span>
                </div>
              </div>
            )
          })}
      </div>
      <p className="muted small center src">
        Una zona en riesgo hídrico puede traducirse en menor volumen o retraso de cosecha hacia el acopio. Estimación orientativa, no un pronóstico de rendimiento.
      </p>
    </div>
  )
}
