import { useState } from 'react'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icons'
import { usePwa } from '../components/pwa'
import { localISO } from '../data/climate'
import type { LogType } from '../types'

const ROLE_NAME = { productor: 'Productor', tecnico: 'Técnico / asesor', acopio: 'Acopio / agroindustria', admin: 'Administrador' } as const
const LOG_ICON: Record<LogType, string> = { siembra: 'seed', aplicacion: 'spray', cosecha: 'wheat', nota: 'cal' }

export function Profile({ onPick, onHelp, onNotify }: { onPick: (id: string) => void; onHelp: () => void; onNotify: () => void }) {
  const pwa = usePwa()
  const { profile, fields, logs, logout, removeField, addLog } = useApp()
  const [note, setNote] = useState('')
  if (!profile) return null
  const initials = (profile.name || 'U').split(' ').map((s) => s[0]).slice(0, 2).join('').toUpperCase()

  return (
    <div className="screen">
      <section className="profile-head">
        <div className="avatar">{initials}</div>
        <div>
          <h1>{profile.name}</h1>
          <span className="muted small">{profile.email}</span>
          <div style={{ marginTop: 6 }}>
            <span className="chip chip-na">{ROLE_NAME[profile.role]}</span> <span className="chip chip-na">{profile.municipio}</span>
          </div>
        </div>
      </section>

      {profile.role !== 'acopio' && profile.role !== 'admin' && (
        <>
          <div className="section-title">
            <h3>Mis lotes</h3>
          </div>
          <div className="stack-sm">
            {fields.length === 0 && <p className="muted small">Aún no registras lotes.</p>}
            {fields.map((f) => (
              <div className="card field-row" key={f.id}>
                <button className="grow" onClick={() => onPick(f.id)}>
                  <b>{f.name}</b>
                  <small>
                    {f.municipio}
                    {f.areaHa ? ` · ${f.areaHa} ha` : ''}
                    {f.client ? ` · ${f.client}` : ''}
                    {f.sowingDate ? ` · siembra ${f.sowingDate}` : ' · sin fecha de siembra'}
                  </small>
                </button>
                <button className="round-btn sm" aria-label={`Eliminar ${f.name}`} onClick={() => confirm(`¿Eliminar ${f.name}?`) && removeField(f.id)}>
                  <Icon name="trash" size={16} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="section-title">
        <h3>Registro de campaña</h3>
      </div>
      <form
        className="note-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!note.trim()) return
          addLog({ type: 'nota', text: note.trim(), date: localISO(new Date()) })
          setNote('')
        }}
      >
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Agregar una nota de campo…" />
        <button className="btn btn-primary btn-sm">Guardar</button>
      </form>
      <div className="stack-sm">
        {logs.length === 0 && <p className="muted small">Lo que registres (siembra, aplicaciones, cosecha) aparecerá aquí para aprender de cada campaña.</p>}
        {logs.slice(0, 20).map((l) => (
          <div className="card log" key={l.id}>
            <span className="ic-sq ic-na">
              <Icon name={LOG_ICON[l.type]} size={18} />
            </span>
            <div>
              <b>{l.type[0].toUpperCase() + l.type.slice(1)}</b>
              <small>{l.text}</small>
              <small className="muted">{l.date}</small>
            </div>
          </div>
        ))}
      </div>

      <div className="section-title">
        <h3>Fuentes y límites</h3>
      </div>
      <div className="card small muted">
        <p>
          Lluvia, temperatura y humedad de suelo observadas: <b>NASA POWER</b>. Pronóstico a 7 días: <b>Open-Meteo</b>. Mapa y salud del suelo: datos NASA FIRMS / MapBiomas procesados para los 56 municipios de Santa Cruz.
        </p>
        <p>
          Las reglas son simples y explicables, no reemplazan al técnico agrícola. Cuando no hay un dato, se marca como supuesto.
        </p>
      </div>

      <div className="section-title">
        <h3>Ayuda y app</h3>
      </div>
      <div className="stack-sm">
        <button className="card row-link" onClick={onNotify}>
          <span className="ic-sq"><Icon name="bell" /></span>
          <span className="grow"><b>Notificaciones</b><small>Recibe alertas en tu Telegram</small></span>
          <Icon name="right" size={18} />
        </button>
        <button className="card row-link" onClick={onHelp}>
          <span className="ic-sq ic-na"><b aria-hidden>?</b></span>
          <span className="grow"><b>¿Cómo leo esto?</b><small>Semáforo, términos y fuentes de datos</small></span>
          <Icon name="right" size={18} />
        </button>
        {!pwa.installed && (pwa.canInstall || pwa.isIos) && (
          <button className="card row-link" onClick={pwa.canInstall ? pwa.install : undefined}>
            <span className="ic-sq"><Icon name="plus" /></span>
            <span className="grow">
              <b>Instalar AgroClima</b>
              <small>{pwa.canInstall ? 'Añádela a tu pantalla de inicio' : 'En Safari: Compartir → Añadir a pantalla de inicio'}</small>
            </span>
          </button>
        )}
        {pwa.installed && <p className="muted small">AgroClima está instalada en este dispositivo.</p>}
      </div>

      <button className="btn btn-ghost" style={{ marginTop: 14 }} onClick={() => logout()}>
        <Icon name="logout" size={18} /> Cerrar sesión
      </button>
    </div>
  )
}
