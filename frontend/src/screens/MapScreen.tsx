import L, { geoJSON, type Layer, type LeafletMouseEvent, type PathOptions } from 'leaflet'
import { useEffect, useMemo, useRef, useState } from 'react'
import { GeoJSON, MapContainer, Marker, TileLayer, ZoomControl, useMap, useMapEvents } from 'react-leaflet'
import { useApp } from '../AppContext'
import { CropAdviceCard, Carousel, RotationTimeline, SatelliteCards } from '../components/Satellite'
import { Icon, WxIcon } from '../components/Icons'
import { Chip, Spinner, useWeather } from '../components/ui'
import { wxKind } from '../data/climate'
import { findMuni } from '../data/geo'
import { riskLabel, riskTone, type MuniFeature, type MuniProps } from '../data/municipios'
import type { Level } from '../types'

const COLORS: Record<string, string> = { red: '#e5484d', yellow: '#f5b63d', green: '#2fa66a' }
const SC_BOUNDS: [[number, number], [number, number]] = [
  [-20.6, -64.9],
  [-13.4, -57.4],
]

// ---------- Tipos de mapa base ----------
const ESRI = 'https://services.arcgisonline.com/ArcGIS/rest/services'
const BASES = {
  claro: { label: 'Claro', icon: 'map', url: `${ESRI}/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`, max: 13, attr: 'Tiles © Esri, HERE, Garmin, OpenStreetMap' },
  calles: { label: 'Calles', icon: 'pin', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', max: 18, attr: '© OpenStreetMap' },
  satelite: { label: 'Satélite', icon: 'satellite', url: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, max: 16, attr: 'Tiles © Esri, Maxar, Earthstar Geographics' },
  relieve: { label: 'Relieve', icon: 'layers', url: `${ESRI}/World_Topo_Map/MapServer/tile/{z}/{y}/{x}`, max: 16, attr: 'Tiles © Esri, USGS, NOAA' },
} as const
type BaseId = keyof typeof BASES

// ---------- Capas de datos ----------
interface DataLayer {
  id: string
  label: string
  icon: string
  tone: (p: MuniProps) => Level
  legend: [string, string, string]
}
const LAYERS: DataLayer[] = [
  { id: 'fuego', label: 'Quemas', icon: 'fire', tone: (p) => riskTone(p.riesgo) as Level, legend: ['Estable', 'Moderado', 'Crítico'] },
  { id: 'suelo', label: 'Salud del suelo', icon: 'sprout', tone: (p) => (p.salud < 50 ? 'red' : p.salud < 70 ? 'yellow' : 'green'), legend: ['Bueno', 'Medio', 'Agotado'] },
  { id: 'agua', label: 'Agua en raíces', icon: 'drop', tone: (p) => (p.humedad < 40 ? 'red' : p.humedad < 55 ? 'yellow' : 'green'), legend: ['> 55 %', '40–55 %', '< 40 %'] },
  { id: 'calor', label: 'Calor máximo', icon: 'sun', tone: (p) => (p.tmax >= 38 ? 'red' : p.tmax >= 35 ? 'yellow' : 'green'), legend: ['< 35 °C', '35–38 °C', '> 38 °C'] },
  { id: 'lluvia', label: 'Lluvia anual', icon: 'rain', tone: (p) => (p.precip < 900 ? 'red' : p.precip < 1200 ? 'yellow' : 'green'), legend: ['> 1200 mm', '900–1200', '< 900 mm'] },
]

const pinIcon = L.divIcon({
  className: 'user-pin',
  html: '<span></span>',
  iconSize: [30, 30],
  iconAnchor: [15, 30],
})

function FlyTo({ target }: { target: { bounds?: L.LatLngBoundsExpression; point?: [number, number] } | null }) {
  const map = useMap()
  useEffect(() => {
    if (!target) map.flyToBounds(SC_BOUNDS, { duration: 0.8 })
    else if (target.point) map.flyTo(target.point, Math.max(map.getZoom(), 9), { duration: 0.8 })
    else if (target.bounds) map.flyToBounds(target.bounds, { padding: [30, 170], maxZoom: 9, duration: 0.8 })
  }, [target, map])
  return null
}

function ClickCatcher({ active, onPick }: { active: boolean; onPick: (lat: number, lon: number) => void }) {
  useMapEvents({
    click(e: LeafletMouseEvent) {
      if (active) onPick(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

export function MapScreen({
  onUse,
  onAdd,
}: {
  onUse: (muni: string) => void
  onAdd: (muni: string, coords?: { lat: number; lon: number }) => void
}) {
  const { munis } = useApp()
  const [layerId, setLayerId] = useState('fuego')
  const [base, setBase] = useState<BaseId>('claro')
  const [baseOpen, setBaseOpen] = useState(false)
  const [markMode, setMarkMode] = useState(false)
  const [selF, setSelF] = useState<MuniFeature | null>(null)
  const [pin, setPin] = useState<{ lat: number; lon: number } | null>(null)
  const markRef = useRef(false)
  markRef.current = markMode

  const layer = LAYERS.find((l) => l.id === layerId)!
  const sel: MuniProps | null = selF?.properties ?? null
  const collection = useMemo(() => ({ type: 'FeatureCollection' as const, features: munis }), [munis])

  const counts = useMemo(() => {
    const c = { red: 0, yellow: 0, green: 0 }
    munis.forEach((m) => c[layer.tone(m.properties) as keyof typeof c]++)
    return c
  }, [munis, layer])

  const style = (f: MuniFeature, on: boolean): PathOptions => ({
    color: on ? '#073a22' : base === 'satelite' ? '#ffffff' : '#ffffff',
    weight: on ? 3 : 1.1,
    fillColor: COLORS[layer.tone(f.properties)],
    fillOpacity: on ? 0.85 : base === 'satelite' ? 0.5 : 0.6,
  })

  const target = pin ? { point: [pin.lat, pin.lon] as [number, number] } : selF ? { bounds: geoJSON(selF).getBounds() } : null

  return (
    <div className="map-screen">
      <div className="map-head">
        <div className="between">
          <h2>Mapa de Santa Cruz</h2>
          <span className="muted small">{munis.length} municipios</span>
        </div>
        <div className="layer-chips" role="tablist" aria-label="Capa de datos">
          {LAYERS.map((l) => (
            <button key={l.id} role="tab" aria-selected={l.id === layerId} className={l.id === layerId ? 'on' : ''} onClick={() => setLayerId(l.id)}>
              <Icon name={l.icon} size={14} /> {l.label}
            </button>
          ))}
        </div>
      </div>

      {munis.length > 0 && (
        <MapContainer bounds={SC_BOUNDS} maxBounds={[[-23, -68], [-11, -55]]} minZoom={5} zoomControl={false} className={`map ${markMode ? 'marking' : ''}`}>
          <TileLayer key={base} attribution={BASES[base].attr} url={BASES[base].url} maxZoom={BASES[base].max} />
          <ZoomControl position="topright" />
          <GeoJSON
            key={layerId + base + (sel?.municipio ?? '')}
            data={collection}
            style={(f) => style(f as MuniFeature, (f as MuniFeature).properties.municipio === sel?.municipio)}
            onEachFeature={(f, lyr: Layer) => {
              const feat = f as MuniFeature
              lyr.bindTooltip(feat.properties.municipio, { sticky: true, direction: 'top', className: 'muni-tip' })
              type Styled = { setStyle: (s: PathOptions) => void }
              lyr.on({
                click: () => {
                  if (markRef.current) return
                  setPin(null)
                  setSelF(feat)
                },
                mouseover: () => (lyr as unknown as Styled).setStyle({ weight: 2.4, fillOpacity: 0.82, color: '#0b4a2c' }),
                mouseout: () => (lyr as unknown as Styled).setStyle(style(feat, feat.properties.municipio === sel?.municipio)),
              })
            }}
          />
          <ClickCatcher
            active={markMode}
            onPick={(lat, lon) => {
              setSelF(null)
              setPin({ lat, lon })
              setMarkMode(false)
            }}
          />
          {pin && <Marker position={[pin.lat, pin.lon]} icon={pinIcon} />}
          <FlyTo target={target} />
        </MapContainer>
      )}

      {/* Controles flotantes */}
      <div className="map-tools">
        <button className={`tool ${baseOpen ? 'on' : ''}`} onClick={() => setBaseOpen((v) => !v)} aria-label="Tipo de mapa" aria-expanded={baseOpen}>
          <Icon name="layers" size={18} />
        </button>
        <button
          className={`tool ${markMode ? 'on' : ''}`}
          onClick={() => {
            setMarkMode((v) => !v)
            setBaseOpen(false)
          }}
          aria-label="Marcar mi parcela en el mapa"
          aria-pressed={markMode}
        >
          <Icon name="target" size={18} />
        </button>
        {baseOpen && (
          <div className="base-pop" role="menu">
            {(Object.keys(BASES) as BaseId[]).map((id) => (
              <button
                key={id}
                role="menuitemradio"
                aria-checked={base === id}
                className={base === id ? 'on' : ''}
                onClick={() => {
                  setBase(id)
                  setBaseOpen(false)
                }}
              >
                <Icon name={BASES[id].icon} size={15} /> {BASES[id].label}
              </button>
            ))}
          </div>
        )}
      </div>

      {markMode && (
        <div className="map-banner">
          <Icon name="target" size={16} /> Toca el mapa donde está tu parcela
          <button onClick={() => setMarkMode(false)}>Cancelar</button>
        </div>
      )}

      <div className="map-legend">
        <b>{layer.label}</b>
        {(['green', 'yellow', 'red'] as const).map((tone, i) => (
          <span key={tone}>
            <i style={{ background: COLORS[tone] }} /> {layer.legend[i]} <em>{counts[tone]}</em>
          </span>
        ))}
      </div>

      {pin ? (
        <PinSheet
          pin={pin}
          munis={munis}
          onClose={() => setPin(null)}
          onSave={(m) => onAdd(m, pin)}
          onUse={onUse}
        />
      ) : sel ? (
        <div className="map-sheet">
          <button className="sheet-x" onClick={() => setSelF(null)} aria-label="Cerrar">
            ×
          </button>
          <div className="between">
            <h3>{sel.municipio}</h3>
            <Chip level={riskTone(sel.riesgo) as Level}>{riskLabel(sel.riesgo)}</Chip>
          </div>
          <p className="small muted">{sel.alerta}</p>
          <SatelliteCards p={sel} tmax={null} soilPct={null} />
          <details className="rot">
            <summary>
              <Icon name="sprout" size={14} /> Qué sembrar: secuencia recomendada
            </summary>
            <RotationTimeline p={sel} />
          </details>
          <div className="row2">
            <button className="btn btn-primary btn-sm" onClick={() => onUse(sel.municipio)}>
              Ver clima y decisiones
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => onAdd(sel.municipio)}>
              Agregar parcela
            </button>
          </div>
        </div>
      ) : (
        !markMode && (
          <div className="map-hint">
            <Icon name="info" size={15} /> Toca un municipio, o usa el botón de objetivo para marcar tu parcela
          </div>
        )
      )}
    </div>
  )
}

/** Hoja con el clima y las lecturas de la NASA para el punto que marcó el usuario. */
function PinSheet({
  pin,
  munis,
  onClose,
  onSave,
  onUse,
}: {
  pin: { lat: number; lon: number }
  munis: MuniFeature[]
  onClose: () => void
  onSave: (muni: string) => void
  onUse: (muni: string) => void
}) {
  const { data: wx, loading, error } = useWeather(pin.lat, pin.lon)
  const found = useMemo(() => findMuni(pin.lat, pin.lon, munis), [pin, munis])
  const p = found?.feature.properties

  const live = useMemo(() => {
    if (!wx) return { tmax: null as number | null, soil: null as number | null }
    let soil: number | null = null
    for (let i = wx.todayIdx; i >= 0; i--) {
      if (wx.daily[i].soil !== null) {
        soil = wx.daily[i].soil! * 100
        break
      }
    }
    return { tmax: wx.daily[wx.todayIdx]?.tmax ?? null, soil }
  }, [wx])

  const days = wx ? wx.daily.slice(wx.todayIdx, wx.todayIdx + 7) : []
  const dayName = (iso: string, i: number) => (i === 0 ? 'Hoy' : new Date(iso + 'T12:00:00').toLocaleDateString('es-BO', { weekday: 'short' }).replace('.', ''))

  return (
    <div className="map-sheet">
      <button className="sheet-x" onClick={onClose} aria-label="Quitar marcador">
        ×
      </button>
      <div className="between">
        <h3>
          <Icon name="pin" size={15} /> Tu ubicación
        </h3>
        {p && <Chip level={riskTone(p.riesgo) as Level}>{riskLabel(p.riesgo)}</Chip>}
      </div>
      <p className="small muted">
        {p ? `${p.municipio} · ` : ''}
        {pin.lat.toFixed(4)}, {pin.lon.toFixed(4)}
        {found && !found.inside ? ' (fuera de los límites; se usa el municipio más cercano)' : ''}
      </p>

      {loading && !wx ? (
        <Spinner label="Consultando el clima de este punto…" />
      ) : error && !wx ? (
        <p className="notice">{error}</p>
      ) : (
        <>
          <div className="sec" style={{ marginTop: 2 }}>
            <span className="sec-ic">
              <Icon name="cloud" size={15} />
            </span>
            <h3>Cómo va a estar el clima aquí</h3>
          </div>
          <Carousel label="Pronóstico de 7 días">
            {days.map((d, i) => (
              <div key={d.date} className="fday" role="listitem">
                <small>{dayName(d.date, i)}</small>
                <WxIcon kind={wxKind(d.rain >= 10 ? 63 : d.rain >= 1 ? 61 : 1)} size={26} dark />
                <b>{Math.round(d.tmax)}°</b>
                <small>{Math.round(d.tmin)}°</small>
                <span className="fday-rain">{d.rain.toFixed(0)} mm</span>
              </div>
            ))}
          </Carousel>
          {p && (
            <>
              <div className="sec">
                <span className="sec-ic">
                  <Icon name="satellite" size={15} />
                </span>
                <h3>Lecturas de la NASA en este punto</h3>
              </div>
              <SatelliteCards p={p} tmax={live.tmax} soilPct={live.soil} />
              <CropAdviceCard p={p} tmax={live.tmax} soilPct={live.soil} />
              <details className="rot">
                <summary>
                  <Icon name="sprout" size={14} /> Qué sembrar: secuencia recomendada
                </summary>
                <RotationTimeline p={p} />
              </details>
            </>
          )}
          <p className="small muted">Clima: NASA POWER (observado) y Open-Meteo (pronóstico). Guía orientativa: valida con tu técnico.</p>
          {p && (
            <div className="row2">
              <button className="btn btn-primary btn-sm" onClick={() => onSave(p.municipio)}>
                Guardar como parcela
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => onUse(p.municipio)}>
                Ver decisiones
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
