import type { Layer, PathOptions } from 'leaflet'
import { useMemo, useState } from 'react'
import { GeoJSON, MapContainer, TileLayer } from 'react-leaflet'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icons'
import { Chip } from '../components/ui'
import { riskLabel, riskTone, type MuniFeature, type MuniProps } from '../data/municipios'
import type { Level } from '../types'

type Mode = 'riesgo' | 'suelo'

const COLORS: Record<string, string> = { red: '#e5484d', yellow: '#f5b63d', green: '#2fa66a' }
const soilColor = (s: number) => (s < 30 ? '#e5484d' : s < 50 ? '#f5b63d' : '#2fa66a')

export function MapScreen({ onUse, onAdd }: { onUse: (muni: string) => void; onAdd: (muni: string) => void }) {
  const { munis } = useApp()
  const [mode, setMode] = useState<Mode>('riesgo')
  const [sel, setSel] = useState<MuniProps | null>(null)

  const collection = useMemo(() => ({ type: 'FeatureCollection' as const, features: munis }), [munis])

  const style = (f?: MuniFeature): PathOptions => {
    const p = f!.properties
    const color = mode === 'riesgo' ? COLORS[riskTone(p.riesgo)] : soilColor(p.salud)
    const on = sel?.municipio === p.municipio
    return { color: on ? '#0b4a2c' : '#ffffff', weight: on ? 2.5 : 1, fillColor: color, fillOpacity: on ? 0.85 : 0.6 }
  }

  return (
    <div className="map-screen">
      <div className="map-head">
        <h2>Santa Cruz</h2>
        <div className="seg">
          <button className={mode === 'riesgo' ? 'on' : ''} onClick={() => setMode('riesgo')}>
            <Icon name="fire" size={15} /> Presión de quemas
          </button>
          <button className={mode === 'suelo' ? 'on' : ''} onClick={() => setMode('suelo')}>
            <Icon name="leaf" size={15} /> Salud del suelo
          </button>
        </div>
      </div>

      {munis.length > 0 && (
        <MapContainer
          bounds={[
            [-20.6, -64.9],
            [-13.4, -57.4],
          ]}
          maxBounds={[
            [-22, -67],
            [-12, -56]
          ]}
          minZoom={5}
          zoomControl={false}
          className="map"
        >
          <TileLayer attribution="&copy; OpenStreetMap, &copy; CARTO" url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" />
          <GeoJSON
            key={mode + (sel?.municipio ?? '')}
            data={collection}
            style={(f) => style(f as MuniFeature)}
            onEachFeature={(f, layer: Layer) => {
              layer.on('click', () => setSel((f as MuniFeature).properties))
            }}
          />
        </MapContainer>
      )}

      <div className="map-legend">
        {mode === 'riesgo' ? (
          <>
            <span>
              <i style={{ background: COLORS.green }} /> Estable
            </span>
            <span>
              <i style={{ background: COLORS.yellow }} /> Moderado
            </span>
            <span>
              <i style={{ background: COLORS.red }} /> Crítico
            </span>
          </>
        ) : (
          <>
            <span>
              <i style={{ background: COLORS.green }} /> Bueno
            </span>
            <span>
              <i style={{ background: COLORS.yellow }} /> Medio
            </span>
            <span>
              <i style={{ background: COLORS.red }} /> Bajo
            </span>
          </>
        )}
      </div>

      {sel ? (
        <div className="map-sheet">
          <button className="sheet-x" onClick={() => setSel(null)} aria-label="Cerrar">
            ×
          </button>
          <div className="between">
            <h3>{sel.municipio}</h3>
            <Chip level={riskTone(sel.riesgo) as Level}>{riskLabel(sel.riesgo)}</Chip>
          </div>
          <div className="tiles">
            <div className="tile">
              <small>Máx. anual</small>
              <b>{sel.tmax}°</b>
            </div>
            <div className="tile">
              <small>Lluvia anual</small>
              <b>{sel.precip.toFixed(0)} mm</b>
            </div>
            <div className="tile">
              <small>Suelo</small>
              <b>{sel.humedad}%</b>
            </div>
          </div>
          <p className="small">
            <b>{sel.focos}</b> focos de calor en áreas agrícolas (2025) · índice de salud del suelo <b>{sel.salud}/100</b>
          </p>
          <p className="small muted">{sel.alerta}</p>
          <details className="rot">
            <summary>Plan de rotación sugerido</summary>
            <ol>
              {sel.rotacion.split('|').map((s) => (
                <li key={s}>{s.trim()}</li>
              ))}
            </ol>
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
        <div className="map-hint">Toca un municipio para ver su clima, suelo y plan de rotación</div>
      )}
    </div>
  )
}
