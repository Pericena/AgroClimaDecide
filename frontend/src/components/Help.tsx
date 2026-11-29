import { useState } from 'react'
import { Icon } from './Icons'

const STEPS = [
  {
    icon: 'bell',
    title: 'El semáforo te dice cómo está tu lote',
    text: 'Verde: todo favorable. Amarillo: atención, revisa los motivos. Rojo: riesgo alto. Arriba verás siempre el mensaje más importante del día.',
  },
  {
    icon: 'seed',
    title: 'Tres decisiones: sembrar, aplicar, cosechar',
    text: 'Toca cualquiera para ver por qué se recomienda, con los números de lluvia y temperatura, y registrar lo que hiciste.',
  },
  {
    icon: 'map',
    title: 'Mapa y caso de prueba',
    text: 'En Mapa ves los 56 municipios de Santa Cruz. En Caso 23-24 puedes comprobar qué habría marcado la herramienta en la campaña pasada.',
  },
  {
    icon: 'mail',
    title: 'Comparte con tu equipo',
    text: 'Envía el resumen del lote por WhatsApp o Telegram con un toque. Una persona siempre decide: la app es un apoyo.',
  },
]

/** Guía de 4 pasos que se muestra una sola vez y se puede repetir desde Ayuda. */
export function Tour({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0)
  const s = STEPS[i]
  return (
    <div className="sheet-back" role="dialog" aria-modal="true" aria-label="Guía de uso">
      <div className="sheet tour">
        <div className="tour-dots" aria-hidden>
          {STEPS.map((_, k) => (
            <i key={k} className={k === i ? 'on' : k < i ? 'done' : ''} />
          ))}
        </div>
        <span className="tour-ic">
          <Icon name={s.icon} size={28} />
        </span>
        <h3>{s.title}</h3>
        <p className="muted">{s.text}</p>
        <div className="row2">
          <button className="btn btn-ghost btn-sm" onClick={onDone}>
            Omitir
          </button>
          <button className="btn btn-primary btn-sm grow" onClick={() => (i === STEPS.length - 1 ? onDone() : setI(i + 1))}>
            {i === STEPS.length - 1 ? 'Empezar' : 'Siguiente'}
          </button>
        </div>
      </div>
    </div>
  )
}

const GLOSSARY: [string, string][] = [
  ['Etapa del cultivo', 'En qué momento del ciclo está la soya según los días desde la siembra. Cambia cuánta agua necesita.'],
  ['Déficit hídrico', 'Falta de agua: cayó o caerá menos lluvia de la que el cultivo necesita en las próximas dos semanas.'],
  ['Humedad del suelo', 'Cuánta agua hay en la zona de las raíces (estimación de la NASA, no un sensor en tu lote).'],
  ['Ventana de aplicación', 'Los días secos y sin mucho viento en que un producto se aprovecha mejor.'],
]

export function HelpSheet({ onClose, onTour }: { onClose: () => void; onTour: () => void }) {
  return (
    <div className="sheet-back" onClick={onClose} role="dialog" aria-modal="true" aria-label="Ayuda">
      <div className="sheet help" onClick={(e) => e.stopPropagation()}>
        <div className="between">
          <h3>¿Cómo leo esto?</h3>
          <button className="round-btn sm" onClick={onClose} aria-label="Cerrar ayuda">
            ×
          </button>
        </div>
        <div className="help-lights">
          <span><i className="dot dot-green" /> <b>Favorable</b> Sigue con lo planificado.</span>
          <span><i className="dot dot-yellow" /> <b>Atención</b> Revisa los motivos antes de decidir.</span>
          <span><i className="dot dot-red" /> <b>Riesgo alto</b> Conviene posponer o actuar.</span>
        </div>
        <dl className="gloss">
          {GLOSSARY.map(([t, d]) => (
            <div key={t}>
              <dt>{t}</dt>
              <dd>{d}</dd>
            </div>
          ))}
        </dl>
        <p className="small muted">
          Datos: NASA POWER (clima observado), Open-Meteo (pronóstico), NASA FIRMS y MapBiomas (quemas). Los umbrales son orientativos: valida siempre con tu técnico.
        </p>
        <button className="btn btn-ghost btn-sm" onClick={onTour}>
          Ver la guía de nuevo
        </button>
      </div>
    </div>
  )
}
