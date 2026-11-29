import { useEffect, useRef, useState } from 'react'
import { iaChat, iaDisponible, type Nivel } from '../data/ia'
import type { Role } from '../types'
import { Icon } from './Icons'
import { Carousel } from './Satellite'

interface Msg {
  rol: 'usuario' | 'asistente'
  texto: string
  herramientas?: string[]
  noVerificados?: string[]
}

const NIVEL_LABEL: Record<Nivel, string> = { simple: 'Simple', tecnico: 'Técnico', ejecutivo: 'Ejecutivo' }
const NIVEL_DEFAULT: Record<Role, Nivel> = { productor: 'simple', tecnico: 'tecnico', acopio: 'ejecutivo', admin: 'ejecutivo' }
const TOOL_LABEL: Record<string, string> = {
  clima_punto: 'clima NASA y Open-Meteo',
  lecturas_nasa: 'lecturas de la NASA',
  plan_siembras: 'plan de siembras',
  buscar_municipio: 'ubicación',
}
const SUGGESTIONS = [
  '¿Puedo aplicar mañana?',
  '¿Qué debo sembrar aquí?',
  '¿Cómo va el clima esta semana?',
  'Explícame el semáforo',
  '¿Por qué el suelo está así?',
]

/** Convierte el texto simple del modelo (viñetas y negritas) en elementos, sin HTML crudo. */
function Rich({ text }: { text: string }) {
  const lines = text.split('\n').filter((l) => l.trim())
  const bold = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))
  const out: React.ReactNode[] = []
  let items: string[] = []
  const flush = () => {
    if (items.length) {
      out.push(
        <ul key={out.length}>
          {items.map((it, i) => (
            <li key={i}>{bold(it)}</li>
          ))}
        </ul>,
      )
      items = []
    }
  }
  lines.forEach((l) => {
    const m = l.match(/^\s*[*•-]\s+(.*)$/)
    if (m) items.push(m[1])
    else {
      flush()
      out.push(<p key={out.length}>{bold(l)}</p>)
    }
  })
  flush()
  return <>{out}</>
}

export function Assistant({ context, role, onClose }: { context: unknown; role: Role; onClose: () => void }) {
  const [nivel, setNivel] = useState<Nivel>(NIVEL_DEFAULT[role])
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [online, setOnline] = useState<boolean | null>(null)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    iaDisponible().then(setOnline)
  }, [])
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [msgs, busy])

  const send = async (q: string) => {
    const mensaje = q.trim()
    if (!mensaje || busy) return
    setText('')
    const historial = msgs.slice(-6).map((m) => ({ rol: m.rol, texto: m.texto }))
    setMsgs((m) => [...m, { rol: 'usuario', texto: mensaje }])
    setBusy(true)
    try {
      const r = await iaChat({ mensaje, historial, contexto: context, nivel, rol: role })
      setMsgs((m) => [...m, { rol: 'asistente', texto: r.respuesta, herramientas: r.herramientas, noVerificados: r.no_verificados }])
    } catch (e) {
      const msg = (e as Error).message
      setMsgs((m) => [
        ...m,
        { rol: 'asistente', texto: msg === 'sin-servidor' || msg.includes('fetch') ? 'No pude conectar con el servidor de IA. La app sigue funcionando con las reglas y los datos de la NASA.' : msg },
      ])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="sheet-back" role="dialog" aria-modal="true" aria-label="Asistente de IA" onClick={onClose}>
      <div className="sheet assistant" onClick={(e) => e.stopPropagation()}>
        <div className="between">
          <h3>
            <Icon name="spark" size={16} /> Asistente AgroClima
          </h3>
          <button className="round-btn sm" onClick={onClose} aria-label="Cerrar asistente">
            ×
          </button>
        </div>
        <div className="seg-mini" role="radiogroup" aria-label="Nivel de explicación">
          {(Object.keys(NIVEL_LABEL) as Nivel[]).map((n) => (
            <button key={n} role="radio" aria-checked={nivel === n} className={nivel === n ? 'on' : ''} onClick={() => setNivel(n)}>
              {NIVEL_LABEL[n]}
            </button>
          ))}
        </div>

        {online === false && (
          <p className="notice small">
            El servidor de IA no está conectado en esta versión. Puedes probar el asistente ejecutando el backend (ver README). Mientras tanto, la app usa reglas y datos de la NASA.
          </p>
        )}

        <div className="chat" aria-live="polite">
          {msgs.length === 0 && (
            <p className="muted small">
              Pregúntame sobre tu lote en palabras simples. Uso los datos de la NASA, el pronóstico y el semáforo de la app; no invento cifras.
            </p>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`bubble ${m.rol}`}>
              <Rich text={m.texto} />
              {m.herramientas && m.herramientas.length > 0 && (
                <small className="tools">Consultó: {[...new Set(m.herramientas)].map((t) => TOOL_LABEL[t] ?? t).join(', ')}</small>
              )}
              {m.noVerificados && m.noVerificados.length > 0 && (
                <small className="warn">Verifica estas cifras, no pude confirmarlas en los datos: {m.noVerificados.join(', ')}</small>
              )}
            </div>
          ))}
          {busy && <div className="bubble asistente typing">Consultando datos…</div>}
          <div ref={end} />
        </div>

        <Carousel label="Preguntas sugeridas">
          {SUGGESTIONS.map((s) => (
            <button key={s} className="qchip" disabled={busy || online === false} onClick={() => send(s)}>
              {s}
            </button>
          ))}
        </Carousel>

        <form
          className="chat-form"
          onSubmit={(e) => {
            e.preventDefault()
            void send(text)
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe tu pregunta…" maxLength={400} aria-label="Tu pregunta" disabled={online === false} />
          <button className="btn btn-primary btn-sm" disabled={busy || !text.trim() || online === false}>
            Enviar
          </button>
        </form>
        <small className="muted ia-foot">IA: Gemini. Apoyo a la decisión: valida con tu técnico.</small>
      </div>
    </div>
  )
}
