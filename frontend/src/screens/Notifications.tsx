import { useEffect, useState } from 'react'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icons'
import { TopBar } from '../components/ui'
import { useAlerts } from '../AlertsContext'
import { askPermission, notifPermission } from '../lib/alerts'
import { playAlert } from '../lib/sound'
import { API_URL, tgConfig, tgEnviar, tgEstado } from '../data/ia'
import type { NotifyPrefs } from '../types'

const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 20)

export function Notifications({ onBack }: { onBack: () => void }) {
  const { profile, patchProfile, say } = useApp()
  const saved = profile?.notify
  const [prefs, setPrefs] = useState<NotifyPrefs>(saved ?? { code: newCode(), riesgoAlto: true, resumen: false })
  const [bot, setBot] = useState<{ activo: boolean; bot: string | null } | null>(null)
  const [linked, setLinked] = useState<{ vinculado: boolean; usuario: string | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const server = Boolean(API_URL)
  const al = useAlerts()
  const [perm, setPerm] = useState(notifPermission())

  useEffect(() => {
    if (!server) return
    tgConfig().then(setBot).catch(() => setBot(null))
    tgEstado(prefs.code).then(setLinked).catch(() => setLinked(null))
  }, [server, prefs.code])

  const save = async (p = prefs) => {
    setBusy(true)
    await patchProfile({ notify: { ...p, telegram: p.telegram?.replace(/^@/, '').trim() || undefined, phone: p.phone?.trim() || undefined } })
    setBusy(false)
  }

  const link = bot?.bot ? `https://t.me/${bot.bot}?start=${prefs.code}` : null

  const test = async () => {
    setBusy(true)
    try {
      await tgEnviar(prefs.code, 'AgroClima: tu Telegram quedó conectado. Así recibirás las alertas de tus lotes. Es un apoyo a la decisión; consulta a tu técnico.')
      say('Mensaje de prueba enviado a tu Telegram')
    } catch (e) {
      say((e as Error).message === 'sin-servidor' ? 'El servidor de notificaciones no está conectado.' : (e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen overlay-screen">
      <TopBar title="Notificaciones" onBack={onBack} />
      <p className="muted small">Recibe en tu celular un aviso cuando un lote entre en riesgo, sin abrir la app.</p>

      <section className="card perm">
        <h4>
          <Icon name="bell" size={15} /> Alertas en tu celular, al instante
        </h4>
        <p className="muted small">
          Mientras AgroClima esté abierta o instalada, revisa tus lotes cada {al.prefs.intervalMin} minutos y te avisa en cuanto algo cambia: con sonido, vibración y una notificación que aparece en la pantalla.
        </p>
        <div className="row2">
          {perm === 'granted' ? (
            <span className="chip chip-green"><span className="dot dot-green" /> Notificaciones activadas</span>
          ) : perm === 'denied' ? (
            <span className="chip chip-red"><span className="dot dot-red" /> Bloqueadas en el navegador</span>
          ) : perm === 'unsupported' ? (
            <span className="chip chip-yellow"><span className="dot dot-yellow" /> Este navegador no las permite</span>
          ) : (
            <button className="btn btn-primary btn-sm grow" onClick={async () => setPerm(await askPermission())}>
              Activar notificaciones
            </button>
          )}
        </div>
        {perm === 'denied' && <small className="muted">Actívalas en los ajustes del sitio de tu navegador y vuelve aquí.</small>}
        <div className="switches">
          <label>
            <input type="checkbox" checked={al.prefs.sound} onChange={(e) => al.setPrefs({ ...al.prefs, sound: e.target.checked })} />
            <span><b>Sonido</b><small>Un tono distinto para riesgo alto y atención</small></span>
          </label>
          <label>
            <input type="checkbox" checked={al.prefs.vibrate} onChange={(e) => al.setPrefs({ ...al.prefs, vibrate: e.target.checked })} />
            <span><b>Vibración</b><small>En celulares compatibles</small></span>
          </label>
          <label>
            <input type="checkbox" checked={al.prefs.system} onChange={(e) => al.setPrefs({ ...al.prefs, system: e.target.checked })} />
            <span><b>Notificación en la pantalla</b><small>Aparece aunque estés en otra aplicación</small></span>
          </label>
        </div>
        <div className="vol">
          <span>Volumen</span>
          <input type="range" min={0} max={1} step={0.1} value={al.prefs.volume} onChange={(e) => al.setPrefs({ ...al.prefs, volume: Number(e.target.value) })} aria-label="Volumen de las alertas" />
          <button className="link-btn" onClick={() => playAlert('yellow', al.prefs.volume)}>Probar</button>
        </div>
        <label className="field">
          <span>Revisar los lotes cada</span>
          <select value={al.prefs.intervalMin} onChange={(e) => al.setPrefs({ ...al.prefs, intervalMin: Number(e.target.value) })}>
            <option value={5}>5 minutos (más rápido)</option>
            <option value={10}>10 minutos</option>
            <option value={30}>30 minutos (ahorra datos)</option>
          </select>
        </label>
        <label className="field">
          <span>Cuándo avisar</span>
          <select value={al.prefs.sensitivity} onChange={(e) => al.setPrefs({ ...al.prefs, sensitivity: e.target.value as 'normal' | 'alta' })}>
            <option value="normal">Solo riesgo alto (rojo)</option>
            <option value="alta">También en atención (amarillo)</option>
          </select>
        </label>
        <div className="row2">
          <button className="btn btn-ghost btn-sm grow" onClick={() => al.simulate('red')}>Probar alerta roja</button>
          <button className="btn btn-ghost btn-sm grow" onClick={() => al.simulate('yellow')}>Probar amarilla</button>
        </div>
        <small className="muted">Con la app cerrada del todo, los avisos llegan por Telegram (abajo). Las notificaciones con la app cerrada necesitan un servidor de envío, que es una mejora pendiente.</small>
      </section>

      <section className="card how">
        <h4>Cómo se conecta, en 3 pasos</h4>
        <ol className="steps">
          <li><span>1</span> Escribe tu usuario de Telegram (opcional, para identificarte).</li>
          <li><span>2</span> Toca <b>Conectar con el bot</b> y pulsa <b>Iniciar</b> en Telegram.</li>
          <li><span>3</span> Vuelve aquí y envía un mensaje de prueba.</li>
        </ol>
        <small className="muted">Telegram no permite escribir a un usuario o número sin que la persona inicie el chat con el bot. Por eso hace falta el paso 2.</small>
      </section>

      <label className="field">
        <span>Usuario de Telegram</span>
        <input value={prefs.telegram ?? ''} onChange={(e) => setPrefs({ ...prefs, telegram: e.target.value })} placeholder="@tu_usuario" autoCapitalize="none" />
      </label>
      <label className="field">
        <span>Teléfono (opcional)</span>
        <input value={prefs.phone ?? ''} onChange={(e) => setPrefs({ ...prefs, phone: e.target.value })} placeholder="+591 7xxxxxxx" inputMode="tel" />
      </label>

      <div className="card switches">
        <label>
          <input type="checkbox" checked={prefs.riesgoAlto} onChange={(e) => setPrefs({ ...prefs, riesgoAlto: e.target.checked })} />
          <span><b>Alerta de riesgo alto</b><small>Cuando un lote pase a rojo</small></span>
        </label>
        <label>
          <input type="checkbox" checked={prefs.resumen} onChange={(e) => setPrefs({ ...prefs, resumen: e.target.checked })} />
          <span><b>Resumen diario</b><small>Cada mañana, el estado de tus lotes</small></span>
        </label>
      </div>

      <div className="stack-sm">
        {link ? (
          <a className="btn btn-primary" href={link} target="_blank" rel="noopener noreferrer">
            <Icon name="mail" size={18} /> Conectar con el bot de Telegram
          </a>
        ) : (
          <p className="notice small">
            {server
              ? bot?.activo === false
                ? 'El bot de Telegram aún no está activado en el servidor (falta el token de @BotFather).'
                : 'Consultando el servidor de notificaciones…'
              : 'El servidor de notificaciones no está conectado en esta versión. Tus preferencias se guardan igual y se activarán cuando se conecte.'}
          </p>
        )}
        {linked && (
          <p className="small">
            <span className={`dot dot-${linked.vinculado ? 'green' : 'yellow'}`} />{' '}
            {linked.vinculado ? `Conectado${linked.usuario ? ' como @' + linked.usuario : ''}` : 'Aún no conectado: pulsa Iniciar en Telegram'}
          </p>
        )}
        <div className="row2">
          <button className="btn btn-primary btn-sm grow" disabled={busy} onClick={() => save()}>
            Guardar preferencias
          </button>
          <button className="btn btn-ghost btn-sm" disabled={busy || !linked?.vinculado} onClick={test}>
            Mensaje de prueba
          </button>
        </div>
      </div>
      <p className="muted small">Guardamos solo lo necesario y no compartimos tus datos. Puedes borrar tu usuario y desactivar los avisos cuando quieras.</p>
    </div>
  )
}
