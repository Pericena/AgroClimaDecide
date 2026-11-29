import { useEffect } from 'react'
import { useAlerts } from '../AlertsContext'
import type { Level } from '../types'
import { Icon } from './Icons'

const ago = (ts: number) => {
  const m = Math.round((Date.now() - ts) / 60000)
  return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`
}

export const agoText = (ts: number | null) => (ts ? ago(ts) : '—')

/** Bandeja de alertas (campana). Se marca todo como leído al abrirla. */
export function AlertCenter({ onClose, onSettings }: { onClose: () => void; onSettings: () => void }) {
  const { events, markAllRead, clear, lastCheck, checkNow, checking } = useAlerts()
  useEffect(() => {
    const t = window.setTimeout(markAllRead, 1200)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="sheet-back" onClick={onClose} role="dialog" aria-modal="true" aria-label="Alertas">
      <div className="sheet help" onClick={(e) => e.stopPropagation()}>
        <div className="between">
          <h3>
            <Icon name="bell" size={16} /> Alertas
          </h3>
          <button className="round-btn sm" onClick={onClose} aria-label="Cerrar">
            ×
          </button>
        </div>
        <div className="live-row">
          <span className="live-dot" /> En vivo · revisado {agoText(lastCheck)}
          <button className="link-btn" disabled={checking} onClick={() => void checkNow()}>
            {checking ? 'Revisando…' : 'Revisar ahora'}
          </button>
        </div>
        <div className="alert-list">
          {events.length === 0 && <p className="muted small">Sin alertas por ahora. Te avisaremos apenas algo cambie en tus lotes.</p>}
          {events.map((e) => (
            <div key={e.id} className={`alert-item al-${e.level} ${e.read ? '' : 'unread'}`}>
              <span className={`dot dot-${e.level as Level}`} />
              <div>
                <b>{e.title}</b>
                <small>
                  {e.place} · {ago(e.ts)}
                </small>
                <p>{e.text}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="row2">
          <button className="btn btn-ghost btn-sm grow" onClick={onSettings}>
            Sonido y avisos
          </button>
          {events.length > 0 && (
            <button className="btn btn-ghost btn-sm" onClick={clear}>
              Borrar
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/** Aviso superior que aparece cuando llega una alerta nueva. */
export function AlertBanner({ onOpen }: { onOpen: () => void }) {
  const { banner, dismissBanner } = useAlerts()
  if (!banner) return null
  return (
    <div className={`alert-banner ab-${banner.level}`} role="alert">
      <button className="ab-main" onClick={() => { dismissBanner(); onOpen() }}>
        <span className="ab-ic">
          <Icon name="alert" size={18} />
        </span>
        <span>
          <b>{banner.title}</b>
          <small>
            {banner.place}: {banner.text}
          </small>
        </span>
      </button>
      <button className="ab-x" onClick={dismissBanner} aria-label="Cerrar aviso">
        ×
      </button>
    </div>
  )
}
