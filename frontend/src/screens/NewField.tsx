import { useMemo, useState } from 'react'
import { useApp } from '../AppContext'
import { CROP_LIST, CropIcon } from '../components/Crops'
import { Icon } from '../components/Icons'
import { TopBar } from '../components/ui'

export function NewField({
  onDone,
  presetMuni,
  presetCoords,
}: {
  onDone: (id?: string) => void
  presetMuni?: string
  presetCoords?: { lat: number; lon: number }
}) {
  const { munis, profile, addField, say } = useApp()
  const names = useMemo(() => munis.map((m) => m.properties.municipio).sort((a, b) => a.localeCompare(b, 'es')), [munis])
  const [name, setName] = useState('')
  const [municipio, setMunicipio] = useState(presetMuni ?? profile?.municipio ?? 'San Julián')
  const [sowing, setSowing] = useState('')
  const [area, setArea] = useState('')
  const [client, setClient] = useState('')
  const [custom, setCustom] = useState<{ lat: number; lon: number } | null>(
    presetCoords ? { lat: +presetCoords.lat.toFixed(4), lon: +presetCoords.lon.toFixed(4) } : null,
  )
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
      <TopBar title="Registrar mi lote" onBack={() => onDone()} />

      <section className="card explain">
        <h4>
          <Icon name="info" size={15} /> ¿Qué es un lote?
        </h4>
        <p>
          Es el terreno donde cultivas. Al registrarlo, AgroClima mira el clima de ese lugar y te dice <b>cuándo sembrar, aplicar o cosechar</b>.
        </p>
        <ol className="mini-steps">
          <li>
            <Icon name="pin" size={16} /> Dónde está
          </li>
          <li>
            <Icon name="sprout" size={16} /> Qué cultivas
          </li>
          <li>
            <Icon name="cal" size={16} /> Cuándo sembraste
          </li>
        </ol>
      </section>

      <form className="stack" onSubmit={submit}>
        <div className="form-sec">
          <span className="fs-n">1</span>
          <h4>Dónde está tu lote</h4>
        </div>
        <label className="field">
          <span>Nombre (para reconocerlo)</span>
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
        <button type="button" className="btn btn-ghost btn-sm" onClick={locate}>
          <Icon name="target" size={16} /> Usar mi ubicación exacta (GPS)
        </button>
        {lat !== undefined && lon !== undefined && (
          <p className="muted small">
            Se calculará el clima en {lat.toFixed(3)}, {lon.toFixed(3)} {custom ? (presetCoords ? '(el punto que marcaste en el mapa)' : '(tu GPS)') : '(centro del municipio)'}.
          </p>
        )}

        <div className="form-sec">
          <span className="fs-n">2</span>
          <h4>Qué cultivas</h4>
        </div>
        <div className="crop-pick" role="radiogroup" aria-label="Cultivo">
          {CROP_LIST.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={c.active} disabled={!c.active} className={c.active ? 'on' : ''}>
              <CropIcon name={c.label} size={24} />
              <span>{c.label}</span>
              {!c.active && <small>Pronto</small>}
            </button>
          ))}
        </div>
        <p className="muted small">Por ahora AgroClima está calibrada para soya de verano. Los demás cultivos llegarán en próximas versiones.</p>

        <div className="form-sec">
          <span className="fs-n">3</span>
          <h4>Cuándo sembraste</h4>
        </div>
        <label className="field">
          <span>Fecha de siembra (déjala vacía si aún no sembraste)</span>
          <input type="date" value={sowing} onChange={(e) => setSowing(e.target.value)} />
        </label>
        <p className="muted small">Con esta fecha calculamos en qué etapa está tu soya y cuánta agua necesita.</p>

        <div className="form-sec">
          <span className="fs-n">4</span>
          <h4>Datos opcionales</h4>
        </div>
        <label className="field">
          <span>Superficie (hectáreas)</span>
          <input type="number" min="0" inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Ej.: 120" />
        </label>
        {profile?.role === 'tecnico' && (
          <label className="field">
            <span>Productor o cliente</span>
            <input value={client} onChange={(e) => setClient(e.target.value)} placeholder="Nombre del productor" />
          </label>
        )}
        <button className="btn btn-primary" disabled={busy || !m}>
          {busy ? 'Guardando…' : 'Guardar mi lote'}
        </button>
      </form>
    </div>
  )
}
