import { geoJSON, type Layer, type PathOptions } from 'leaflet'
import { useEffect, useMemo, useState } from 'react'
import { GeoJSON, MapContainer, TileLayer, ZoomControl, useMap } from 'react-leaflet'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icons'
import { Chip } from '../components/ui'
import { riskLabel, riskTone, type MuniFeature, type MuniProps } from '../data/municipios'
import type { Level } from '../types'

type Mode = 'riesgo' | 'suelo'

const COLORS: Record<string, string> = { red: '#e5484d', yellow: '#f5b63d', green: '#2fa66a' }
const soilColor = (s: number) => (s < 30 ? COLORS.red : s < 50 ? COLORS.yellow : COLORS.green)
const SC_BOUNDS: [[number, number], [number, number]] = [
  [-20.6, -64.9],
  [-13.4, -57.4],
]

/** Acerca la vista al municipio elegido (o regresa a todo Santa Cruz). */
function FlyTo({ feature }: { feature: MuniFeature | null }) {
  const map = useMap()
  useEffect(() => {
    if (feature) map.flyToBounds(geoJSON(feature).getBounds(), { padding: [30, 150], maxZoom: 9, duration: 0.8 })
    else map.flyToBounds(SC_BOUNDS, { duration: 0.8 })
  }, [feature, map])
  return null
}

export function MapScreen({ onUse, onAdd }: { onUse: (muni: string) => void; onAdd: (muni: string) => void }) {
  const { munis } = useApp()
  const [mode, setMode] = useState<Mode>('riesgo')
  const [selF, setSelF] = useState<MuniFeature | null>(null)
  const sel: MuniProps | null = selF?.properties ?? null

  const collection = useMemo(() => ({ type: 'FeatureCollection' as const, features: munis }), [munis])

  const counts = useMemo(() => {
    const c = { red: 0, yellow: 0, green: 0 }
    munis.forEach((m) => c[riskTone(m.properties.riesgo) as Level & keyof typeof c]++)
    return c
  }, [munis])

  const baseStyle = (f: MuniFeature, on: boolean): PathOptions => {
    const p = f.properties
    const color = mode === 'riesgo' ? COLORS[riskTone(p.riesgo)] : soilColor(p.salud)
    return { color: on ? '#073a22' : '#ffffff', weight: on ? 3 : 1.2, fillColor: color, fillOpacity: on ? 0.9 : 0.62 }
  }

  return (
    <div className="map-screen">
      <div className="map-head">
        <div className="between">
          <h2>Mapa de Santa Cruz</h2>
          <span className="muted small">{munis.length} municipios</span>
        </div>
        <div className="seg">
          <button className={mode === 'riesgo' ? 'on' : ''} onClick={() => setMode('riesgo')}>
            <Icon name="fire" size={15} /> Presión de quemas
          </button>
          <button className={mode === 'suelo' ? 'on' : ''} onClick={() => setMode('suelo')}>
            <Icon name="leaf" size={15} /> Salud del suelo
          </button>
        </div>
        <div className="map-stats">
          <span><i style={{ background: COLORS.red }} />{counts.red} críticos</span>
          <span><i style={{ background: COLORS.yellow }} />{counts.yellow} moderados</span>
          <span><i style={{ background: COLORS.green }} />{counts.green} estables</span>
        </div>
      </div>

      {munis.length > 0 && (
        <MapContainer bounds={SC_BOUNDS} maxBounds={[[-22.5, -67.5], [-11.5, -55.5]]} minZoom={5} zoomControl={false} className="map">
          <TileLayer
            attribution="Tiles &copy; Esri, HERE, Garmin, OpenStreetMap contributors"
            url="https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
            maxZoom={13}
          />
          <ZoomControl position="topright" />
          <GeoJSON
            key={mode + (sel?.municipio ?? '')}
            data={collection}
            style={(f) => baseStyle(f as MuniFeature, (f as MuniFeature).properties.municipio === sel?.municipio)}
            onEachFeature={(f, layer: Layer) => {
              const feat = f as MuniFeature
              layer.bindTooltip(feat.properties.municipio, { sticky: true, direction: 'top', className: 'muni-tip' })
              layer.on({
                click: () => setSelF(feat),
                mouseover: () => (layer as unknown as { setStyle: (s: PathOptions) => void }).setStyle({ weight: 2.6, fillOpacity: 0.85, color: '#0b4a2c' }),
                mouseout: () => (layer as unknown as { setStyle: (s: PathOptions) => void }).setStyle(baseStyle(feat, feat.properties.municipio === sel?.municipio)),
              })
            }}
          />
          <FlyTo feature={selF} />
        </MapContainer>
      )}

      <div className="map-legend">
        <b>{mode === 'riesgo' ? 'Quemas agrícolas 2025' : 'Índice de suelo'}</b>
        <span><i style={{ background: COLORS.green }} /> {mode === 'riesgo' ? 'Estable' : 'Bueno'}</span>
        <span><i style={{ background: COLORS.yellow }} /> {mode === 'riesgo' ? 'Moderado' : 'Medio'}</span>
        <span><i style={{ background: COLORS.red }} /> {mode === 'riesgo' ? 'Crítico' : 'Bajo'}</span>
      </div>

      {sel ? (
        <div className="map-sheet">
          <button className="sheet-x" onClick={() => setSelF(null)} aria-label="Cerrar">×</button>
          <div className="between">
            <h3>{sel.municipio}</h3>
            <Chip level={riskTone(sel.riesgo) as Level}>{riskLabel(sel.riesgo)}</Chip>
          </div>
          <div className="tiles">
            <div className="tile"><small>Máx. anual</small><b>{sel.tmax}°</b></div>
            <div className="tile"><small>Lluvia anual</small><b>{sel.precip.toFixed(0)} mm</b></div>
            <div className="tile"><small>Suelo</small><b>{sel.humedad}%</b></div>
          </div>
          <p className="small">
            <b>{sel.focos}</b> focos de calor en áreas agrícolas (2025) · índice de presión sobre el suelo <b>{sel.salud}/100</b>
          </p>
          <p className="small muted">{sel.alerta}</p>
          <details className="rot">
            <summary>Plan de rotación sugerido</summary>
            <ol>{sel.rotacion.split('|').map((s) => <li key={s}>{s.trim()}</li>)}</ol>
          </details>
          <p className="small muted">Fuente: NASA POWER (clima), NASA FIRMS + MapBiomas (quemas). El índice es una estimación, no un análisis de laboratorio.</p>
          <div className="row2">
            <button className="btn btn-primary btn-sm" onClick={() => onUse(sel.municipio)}>Ver clima y decisiones</button>
            <button className="btn btn-ghost btn-sm" onClick={() => onAdd(sel.municipio)}>Agregar parcela</button>
          </div>
        </div>
      ) : (
        <div className="map-hint">Toca un municipio para ver su clima, suelo y plan de rotación</div>
      )}
    </div>
  )
}
