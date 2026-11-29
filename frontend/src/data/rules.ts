import type { AlertItem, DailyWx, Decision, Evaluation, Level, Stage } from '../types'
import { daysBetween } from './climate'

/**
 * Reglas simples y explicables para soja de verano.
 * SUPUESTO: umbrales orientativos que deben ajustarse con criterio agronómico local.
 */
export const STAGES: Stage[] = [
  { id: 'VE', name: 'Emergencia', from: 0, to: 10, need: 20 },
  { id: 'V', name: 'Crecimiento vegetativo', from: 10, to: 40, need: 30 },
  { id: 'R1', name: 'Floración (R1–R2)', from: 40, to: 60, need: 40 },
  { id: 'R3', name: 'Formación de vainas (R3–R4)', from: 60, to: 80, need: 45 },
  { id: 'R5', name: 'Llenado de grano (R5–R6)', from: 80, to: 105, need: 45 },
  { id: 'R7', name: 'Madurez (R7–R8)', from: 105, to: 125, need: 15 },
  { id: 'H', name: 'Lista para cosecha', from: 125, to: 999, need: 0 },
]
export const CYCLE_DAYS = 125

export function stageFor(das?: number): Stage | null {
  if (das === undefined || das < 0) return null
  return STAGES.find((s) => das >= s.from && das < s.to) ?? STAGES[STAGES.length - 1]
}

const sum = (a: number[]) => a.reduce((s, v) => s + v, 0)
const rank: Record<Level, number> = { na: 0, green: 1, yellow: 2, red: 3 }
export const worst = (levels: Level[]): Level => levels.reduce<Level>((w, l) => (rank[l] > rank[w] ? l : w), 'na')
const mm = (n: number) => `${n.toFixed(0)} mm`

export function evaluate(days: DailyWx[], idx: number, sowing?: string): Evaluation {
  const today = days[idx]
  const das = sowing ? daysBetween(sowing, today.date) : undefined
  const stage = stageFor(das)

  const past = (n: number) => days.slice(Math.max(0, idx - n + 1), idx + 1)
  const next = (n: number) => days.slice(idx + 1, idx + 1 + n)
  const rain7 = sum(past(7).map((d) => d.rain))
  const rain10 = sum(past(10).map((d) => d.rain))
  const rainNext3 = sum(next(3).map((d) => d.rain))
  const rainNext5 = sum(next(5).map((d) => d.rain))
  const rainNext7 = sum(next(7).map((d) => d.rain))
  const tmaxNext3 = Math.max(today.tmax, ...next(3).map((d) => d.tmax))
  let soil: number | null = null
  for (let i = idx; i >= Math.max(0, idx - 10); i--) {
    if (days[i].soil !== null) {
      soil = days[i].soil
      break
    }
  }
  let dryDays = 0
  for (let i = idx; i >= 0 && days[i].rain < 1; i--) dryDays++

  const soilTxt = soil !== null ? `humedad del suelo ${(soil * 100).toFixed(0)} %` : 'humedad del suelo sin dato (supuesto)'
  const sowed = das !== undefined && das >= 0
  const needWeek = stage?.need ?? 0

  // ---------- Alertas de riesgo ----------
  const alerts: AlertItem[] = []

  // Déficit hídrico
  {
    let level: Level = 'na'
    let text = 'Sin cultivo en campo: no aplica.'
    if (sowed && needWeek > 0) {
      const supply = rain7 + rainNext7
      const ratio = supply / (needWeek * 2)
      level = ratio < 0.4 || (soil !== null && soil < 0.2) ? 'red' : ratio < 0.7 || (soil !== null && soil < 0.3) ? 'yellow' : 'green'
      const soilDry = soil !== null && soil < (ratio < 0.7 ? 1 : 0.4)
      text =
        level === 'green'
          ? `Lluvia suficiente: ${mm(supply)} en 14 días (se necesitan ~${mm(needWeek * 2)}).`
          : ratio >= 0.7
            ? `Suelo seco pese a la lluvia: ${soilTxt}; ${mm(supply)} en 14 días (se necesitan ~${mm(needWeek * 2)}). Vigila las raíces.`
            : `Riesgo de déficit hídrico: ${mm(supply)} en 14 días frente a ~${mm(needWeek * 2)} que pide el cultivo${soilDry ? `; ${soilTxt}` : ''}.`
    } else if (sowed) {
      text = 'En esta etapa el cultivo ya no depende de la lluvia.'
    } else if (soil !== null && soil < 0.3) {
      level = 'yellow'
      text = `Suelo seco antes de sembrar (${(soil * 100).toFixed(0)} %).`
    }
    alerts.push({ id: 'deficit', label: 'Déficit hídrico', level, text })
  }

  // Exceso de lluvia
  {
    const level: Level = rainNext3 >= 60 || rain7 >= 200 ? 'red' : rainNext3 >= 35 || rain7 >= 130 ? 'yellow' : 'green'
    alerts.push({
      id: 'exceso',
      label: 'Exceso de lluvia',
      level,
      text:
        level === 'green'
          ? `Sin exceso: ${mm(rainNext3)} previstos en 3 días y ${mm(rain7)} en la última semana.`
          : `Mucha agua: ${mm(rainNext3)} previstos en 3 días y ${mm(rain7)} caídos esta semana. Riesgo de anegamiento y erosión.`,
    })
  }

  // Calor en etapas sensibles
  {
    const sensitive = stage && ['R1', 'R3', 'R5'].includes(stage.id)
    const level: Level = tmaxNext3 >= 38 ? 'red' : tmaxNext3 >= 35 ? 'yellow' : 'green'
    alerts.push({
      id: 'calor',
      label: 'Estrés por calor',
      level: sensitive || level === 'green' ? level : level === 'red' ? 'yellow' : 'green',
      text:
        level === 'green'
          ? `Temperaturas manejables: máxima de ${tmaxNext3.toFixed(0)} °C en los próximos 3 días.`
          : `Máxima de ${tmaxNext3.toFixed(0)} °C en los próximos 3 días${sensitive ? ' durante una etapa sensible (' + stage?.name + ')' : ''}.`,
    })
  }

  // ---------- Decisiones ----------
  const decisions: Decision[] = []

  // Sembrar
  {
    const supply = rain10 + rainNext5
    let level: Level
    let headline: string
    let tip: string
    if (sowed) {
      level = 'na'
      headline = 'Ya sembrada'
      tip = 'Esta decisión aplica antes de la siembra.'
    } else {
      level = supply >= 50 && (soil === null || soil >= 0.45) ? 'green' : supply >= 25 ? 'yellow' : 'red'
      headline =
        level === 'green' ? 'Buen momento para sembrar' : level === 'yellow' ? 'Siembra con precaución' : 'Conviene esperar la lluvia'
      tip =
        level === 'green'
          ? 'Hay agua suficiente para una emergencia pareja.'
          : 'Sembrar sin humedad adecuada arriesga una emergencia despareja y resiembra.'
    }
    decisions.push({
      id: 'sembrar',
      label: 'Sembrar',
      level,
      headline,
      why: [
        `Lluvia últimos 10 días: ${mm(rain10)}; próximos 5 días: ${mm(rainNext5)}.`,
        `Referencia: ≥ 50 mm entre ambos y ${soilTxt}.`,
        `Racha seca actual: ${dryDays} día(s) sin lluvia relevante.`,
      ],
      tip,
    })
  }

  // Aplicar
  {
    const aplicable = sowed && stage && !['R7', 'H'].includes(stage.id)
    let level: Level = 'na'
    let headline = 'Registra la fecha de siembra'
    let tip = 'Con la fecha de siembra calculamos la etapa y la ventana de aplicación.'
    const t0 = next(1).reduce((s, d) => s + d.rain, today.rain)
    const wind = Math.max(...[today, ...next(2)].map((d) => d.wind ?? 0))
    const deficitRed = alerts[0].level === 'red'
    if (sowed && !aplicable) {
      headline = 'No se recomiendan aplicaciones'
      tip = 'En madurez y cosecha se evitan aplicaciones.'
    }
    if (aplicable) {
      if (t0 >= 5) {
        level = 'red'
        headline = 'Lluvia inminente: posponer'
        tip = 'La lluvia lava el producto y reduce su eficacia.'
      } else if (deficitRed) {
        level = 'red'
        headline = 'Déficit hídrico: conviene postergar la aplicación'
        tip = 'Un cultivo estresado por sequía tolera peor los productos. Aplica cuando se recupere la humedad.'
      } else if (wind >= 15 || tmaxNext3 >= 34) {
        level = 'yellow'
        headline = 'Aplica temprano en la mañana'
        tip = 'Viento o calor aumentan la deriva y la evaporación: elige las primeras horas.'
      } else {
        level = 'green'
        headline = 'Ventana buena para aplicar'
        tip = 'Condiciones secas y estables en las próximas 48 horas.'
      }
    }
    decisions.push({
      id: 'aplicar',
      label: 'Aplicar',
      level,
      headline,
      why:
        level === 'na'
          ? ['Sin datos de etapa para evaluar.']
          : [
              `Lluvia hoy y mañana: ${mm(t0)} (más de 5 mm lava el producto).`,
              `Viento máximo 3 días: ${wind > 0 ? wind.toFixed(0) + ' km/h' : 'sin dato (supuesto)'}; temperatura máx.: ${tmaxNext3.toFixed(0)} °C.`,
              `Estado hídrico del cultivo: ${alerts[0].level === 'red' ? 'estresado' : alerts[0].level === 'yellow' ? 'justo' : 'adecuado'}.`,
            ],
      tip,
    })
  }

  // Cosechar
  {
    let level: Level = 'na'
    let headline = 'Aún no es época de cosecha'
    let tip = 'Esta decisión aplica desde la madurez del cultivo.'
    if (das !== undefined && das >= 105) {
      const ready = das >= 125
      if (rainNext3 >= 15) {
        level = 'red'
        headline = 'Lluvia prevista: riesgo para la calidad del grano'
        tip = 'La lluvia en madurez sube la humedad del grano y provoca pérdidas por vaina.'
      } else if (!ready || rainNext3 >= 5) {
        level = 'yellow'
        headline = ready ? 'Cosecha posible con cuidado' : 'Casi lista: prepara la cosecha'
        tip = ready ? 'Hay lluvia ligera prevista; vigila la humedad del grano.' : 'Aún faltan días para la madurez completa.'
      } else {
        level = 'green'
        headline = 'Buena ventana de cosecha'
        tip = 'Días secos por delante: aprovecha para cosechar y coordinar el acopio.'
      }
    }
    decisions.push({
      id: 'cosechar',
      label: 'Cosechar',
      level,
      headline,
      why:
        level === 'na'
          ? [das !== undefined && das >= 0 ? `Faltan ${Math.max(0, 105 - das)} días para la madurez.` : 'Sin cultivo sembrado.']
          : [`Lluvia próximos 3 días: ${mm(rainNext3)}.`, `Días desde siembra: ${das} (ciclo de referencia ~${CYCLE_DAYS}).`],
      tip,
    })
  }

  // ---------- Resumen ----------
  const alertWorst = worst(alerts.map((a) => a.level))
  const decWorst = worst(decisions.map((d) => d.level))
  // Un lote está "en riesgo" por el clima; una decisión roja (p. ej. posponer aplicación) solo pide atención
  const overall: Level = alertWorst === 'green' && (decWorst === 'red' || decWorst === 'yellow') ? 'yellow' : alertWorst
  const items = [
    ...decisions.filter((d) => d.level !== 'na').map((d) => ({ level: d.level, text: `${d.label}: ${d.headline}.` })),
    ...alerts.map((a) => ({ level: a.level, text: a.text })),
  ].sort((a, b) => rank[b.level] - rank[a.level])
  const headline =
    items[0] && (items[0].level === 'red' || items[0].level === 'yellow')
      ? items[0].text
      : 'Condiciones favorables para las próximas decisiones.'

  return {
    das,
    stage,
    daysToHarvest: das !== undefined ? Math.max(0, CYCLE_DAYS - das) : undefined,
    metrics: { rain7, rainNext3, rainNext7, soil, tmaxNext3, dryDays },
    alerts,
    decisions,
    overall,
    headline,
  }
}

export const levelName: Record<Level, string> = {
  green: 'Favorable',
  yellow: 'Atención',
  red: 'Riesgo alto',
  na: 'No aplica',
}
