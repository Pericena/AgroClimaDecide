import type { Evaluation } from '../types'
import { levelName } from '../data/rules'

const EMOJI = { green: '🟢', yellow: '🟡', red: '🔴', na: '⚪' } as const

/** Mensaje corto y claro, pensado para leerse en el celular dentro de WhatsApp o Telegram. */
export function alertText(place: string, sub: string, ev: Evaluation): string {
  const m = ev.metrics
  const lines = [
    `🌱 *AgroClima* · ${place} (${sub})`,
    `${EMOJI[ev.overall]} ${levelName[ev.overall]}: ${ev.headline}`,
    ev.stage ? `Etapa: ${ev.stage.name}${ev.das !== undefined ? ` (día ${ev.das})` : ''}` : '',
    `Suelo ${m.soil !== null ? (m.soil * 100).toFixed(0) + ' %' : 's/d'} · Lluvia 7 d ${m.rain7.toFixed(0)} mm · Máx. 3 d ${m.tmaxNext3.toFixed(0)} °C`,
    '',
    ...ev.decisions.filter((d) => d.level !== 'na').map((d) => `${EMOJI[d.level]} ${d.label}: ${d.headline}`),
    '',
    'Fuente: NASA POWER + Open-Meteo. Apoyo a la decisión, consulta a tu técnico.',
  ]
  return lines.filter((l, i) => l !== '' || lines[i - 1] !== '').join('\n')
}

export function ShareButtons({ text }: { text: string }) {
  const wa = `https://wa.me/?text=${encodeURIComponent(text)}`
  const tg = `https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${encodeURIComponent(text)}`
  return (
    <div className="share">
      <a className="share-btn wa" href={wa} target="_blank" rel="noopener noreferrer">
        Enviar por WhatsApp
      </a>
      <a className="share-btn tg" href={tg} target="_blank" rel="noopener noreferrer">
        Enviar por Telegram
      </a>
    </div>
  )
}
