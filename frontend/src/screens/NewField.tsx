import { useMemo, useState } from 'react'
import { useApp } from '../AppContext'
import { TopBar } from '../components/ui'
import { Icon } from '../components/Icons'

export function NewField({ onDone, presetMuni, presetCoords }: { onDone: (id?: string) => void; presetMuni?: string; presetCoords?: { lat: number; lon: number } }) {
  const { munis, profile, addField, say } = useApp()
  const names = useMemo(() => munis.map((m) => m.properties.municipio).sort((a, b) => a.localeCompare(b, 'es')), [munis])
  const [name, setName] = useState('')
  const [municipio, setMunicipio] = useState(presetMuni ?? profile?.municipio ?? 'San Julián')
  const [sowing, setSowing] = useState('')
  const [area, setArea] = useState('')
  const [client, setClient] = useState('')
  const [custom, setCustom] = useState<{ lat: number; lon: number } | null>(presetCoords ? { lat: +presetCoords.lat.toFixed(4), lon: +presetCoords.lon.toFixed(4) } : null)
  const [busy, setBusy] = useState(false)

  const m = munis.find((x) => x.properties.municipio === municipio)
  const lat = custom?.lat ?? m?.properties.lat
  const lon = custom?.lon ?? m?.properties.lon

  const locate = () => {
    if (!navigator.geolocation) return say('Tu dispositivo no permite ubicación.')
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setCustom({ lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4) })
        say('Ubicación del lote tomada de tu GPS')
      },
      () => say('No se pudo obtener tu ubicación.'),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (lat === undefined || lon === undefined) return
    setBusy(true)
    const f = await addField({
      name: name.trim() || `Lote ${municipio}`,
      municipio,
      lat,
      lon,
      sowingDate: sowing || undefined,
      areaHa: area ? Number(area) : undefined,
      client: client.trim() || undefined,
    })
    setBusy(false)
    onDone(f.id)
  }

  return (
    <div className="screen overlay-screen">
      <TopBar title="Nueva parcela" onBack={() => onDone()} />
      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span>Nombre del lote</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Lote norte" />
        </label>
        <label className="field">
          <span>Municipio</span>
          <select
            value={municipio}
            onChange={(e) => {
              setMunicipio(e.target.value)
              setCustom(null)
            }}
          >
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <button type="button" className="btn btn-ghost" onClick={locate}>
          <Icon name="pin" size={18} /> Usar mi ubicación exacta
        </button>
        {lat !== undefined && lon !== undefined && (
          <p className="muted small">
            Clima calculado en {lat.toFixed(3)}, {lon.toFixed(3)} {custom ? (presetCoords ? '(el punto que marcaste en el mapa)' : '(tu GPS)') : '(centro del municipio)'}
          </p>
        )}
        <label className="field">
          <span>Cultivo</span>
          <input value="Soja de verano" disabled />
        </label>
        <label className="field">
          <span>Fecha de siembra (si ya sembraste)</span>
          <input type="date" value={sowing} onChange={(e) => setSowing(e.target.value)} />
        </label>
        <label className="field">
          <span>Superficie (ha)</span>
          <input type="number" min="0" inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Opcional" />
        </label>
        {profile?.role === 'tecnico' && (
          <label className="field">
            <span>Productor o cliente</span>
            <input value={client} onChange={(e) => setClient(e.target.value)} placeholder="Opcional" />
          </label>
        )}
        <button className="btn btn-primary" disabled={busy || !m}>
          {busy ? 'Guardando…' : 'Guardar parcela'}
        </button>
      </form>
    </div>
  )
}
