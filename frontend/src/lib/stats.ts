import type { DailyWx } from '../types'

export type Variable = 'rain' | 'tmax' | 'soil'
export type Gran = 'dia' | 'semana' | 'mes'

export const VAR_META: Record<Variable, { label: string; unit: string; short: string }> = {
  rain: { label: 'Lluvia', unit: 'mm', short: 'Lluvia' },
  tmax: { label: 'Temperatura máxima', unit: '°C', short: 'Temp. máx.' },
  soil: { label: 'Agua en las raíces', unit: '%', short: 'Agua raíces' },
}

export const value = (d: DailyWx, v: Variable): number | null => (v === 'rain' ? d.rain : v === 'tmax' ? d.tmax : d.soil === null ? null : d.soil * 100)

export const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0)
export const sum = (a: number[]) => a.reduce((s, v) => s + v, 0)

export function percentile(a: number[], p: number): number {
  if (!a.length) return 0
  const s = [...a].sort((x, y) => x - y)
  const i = (s.length - 1) * p
  const lo = Math.floor(i)
  const hi = Math.ceil(i)
  return s[lo] + (s[hi] - s[lo]) * (i - lo)
}

/** Pendiente por día de una regresión lineal simple (mínimos cuadrados). */
export function slope(y: number[]): number {
  const n = y.length
  if (n < 3) return 0
  const mx = (n - 1) / 2
  const my = mean(y)
  let num = 0
  let den = 0
  y.forEach((v, i) => {
    num += (i - mx) * (v - my)
    den += (i - mx) ** 2
  })
  return den ? num / den : 0
}

export function longestStreak(days: DailyWx[], test: (d: DailyWx) => boolean): { len: number; start: string; end: string } {
  let best = { len: 0, start: '', end: '' }
  let cur = 0
  let s = ''
  days.forEach((d, i) => {
    if (test(d)) {
      if (cur === 0) s = d.date
      cur++
      if (cur > best.len) best = { len: cur, start: s, end: days[i].date }
    } else cur = 0
  })
  return best
}

export interface Point {
  label: string
  value: number | null
  date: string
}

/** Agrupa por día, semana (lunes) o mes. La lluvia se suma; temperatura y humedad se promedian. */
export function aggregate(days: DailyWx[], v: Variable, g: Gran): Point[] {
  const key = (iso: string) => {
    if (g === 'dia') return iso
    const d = new Date(iso + 'T12:00:00')
    if (g === 'mes') return iso.slice(0, 7)
    const day = (d.getDay() + 6) % 7
    d.setDate(d.getDate() - day)
    return d.toISOString().slice(0, 10)
  }
  const groups = new Map<string, number[]>()
  days.forEach((d) => {
    const x = value(d, v)
    const k = key(d.date)
    if (!groups.has(k)) groups.set(k, [])
    if (x !== null) groups.get(k)!.push(x)
  })
  return [...groups.entries()].map(([k, a]) => ({
    date: k,
    label: g === 'mes' ? new Date(k + '-15T12:00:00').toLocaleDateString('es-BO', { month: 'short' }) : new Date(k + 'T12:00:00').toLocaleDateString('es-BO', { day: 'numeric', month: 'short' }),
    value: a.length ? (v === 'rain' ? sum(a) : mean(a)) : null,
  }))
}

export interface Thresholds {
  dry: number // lluvia diaria bajo la cual el día se considera seco (mm)
  heat: number // temperatura máxima de estrés (°C)
  soilLow: number // humedad de raíces baja (%)
}

export interface Kpis {
  rainTotal: number
  rainPrev: number | null
  dryDays: number
  dryStreak: { len: number; start: string; end: string }
  heatDays: number
  soilLowDays: number
  soilKnown: number
  tmaxMean: number
  tmaxP90: number
  rainMedianWet: number
  trend: { v: Variable; perMonth: number } | null
  n: number
}

export function computeKpis(cur: DailyWx[], prev: DailyWx[] | null, th: Thresholds, v: Variable): Kpis {
  const wetRain = cur.filter((d) => d.rain >= 1).map((d) => d.rain)
  const soilDays = cur.filter((d) => d.soil !== null)
  const series = cur.map((d) => value(d, v)).filter((x): x is number => x !== null)
  return {
    rainTotal: sum(cur.map((d) => d.rain)),
    rainPrev: prev && prev.length ? sum(prev.map((d) => d.rain)) : null,
    dryDays: cur.filter((d) => d.rain < th.dry).length,
    dryStreak: longestStreak(cur, (d) => d.rain < th.dry),
    heatDays: cur.filter((d) => d.tmax >= th.heat).length,
    soilLowDays: soilDays.filter((d) => d.soil! * 100 < th.soilLow).length,
    soilKnown: soilDays.length,
    tmaxMean: mean(cur.map((d) => d.tmax)),
    tmaxP90: percentile(cur.map((d) => d.tmax), 0.9),
    rainMedianWet: percentile(wetRain, 0.5),
    trend: series.length > 5 ? { v, perMonth: slope(series) * 30 } : null,
    n: cur.length,
  }
}
