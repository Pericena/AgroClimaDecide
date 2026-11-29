import type { DailyWx, HourWx, Weather } from '../types'

const pad = (n: number) => String(n).padStart(2, '0')
export const localISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return localISO(d)
}
export const daysBetween = (a: string, b: string) =>
  Math.round((new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / 86400000)

// ---------- caché local (zonas rurales con poca conectividad) ----------
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<{ value: T; offline: boolean }> {
  const k = 'agro:cache:' + key
  let stored: { t: number; v: T } | null = null
  try {
    stored = JSON.parse(localStorage.getItem(k) || 'null')
  } catch {
    stored = null
  }
  if (stored && Date.now() - stored.t < ttlMs) return { value: stored.v, offline: false }
  try {
    const v = await load()
    try {
      localStorage.setItem(k, JSON.stringify({ t: Date.now(), v }))
    } catch {
      /* cuota llena: se ignora */
    }
    return { value: v, offline: false }
  } catch (e) {
    if (stored) return { value: stored.v, offline: true }
    throw e
  }
}

// ---------- NASA POWER (diario, comunidad AG) ----------
export interface PowerDay {
  tmax: number | null
  tmin: number | null
  rain: number | null
  soil: number | null
}

export async function fetchPower(lat: number, lon: number, start: string, end: string): Promise<Record<string, PowerDay>> {
  const s = start.replaceAll('-', '')
  const e = end.replaceAll('-', '')
  const url =
    `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M_MAX,T2M_MIN,PRECTOTCORR,GWETROOT` +
    `&community=AG&longitude=${lon.toFixed(4)}&latitude=${lat.toFixed(4)}&start=${s}&end=${e}&format=JSON`
  const res = await fetch(url)
  if (!res.ok) throw new Error('NASA POWER ' + res.status)
  const p = (await res.json()).properties.parameter as Record<string, Record<string, number>>
  const ok = (v: number | undefined) => (v === undefined || v <= -990 ? null : v)
  const out: Record<string, PowerDay> = {}
  for (const k of Object.keys(p.PRECTOTCORR ?? {})) {
    out[`${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`] = {
      tmax: ok(p.T2M_MAX?.[k]),
      tmin: ok(p.T2M_MIN?.[k]),
      rain: ok(p.PRECTOTCORR?.[k]),
      soil: ok(p.GWETROOT?.[k]),
    }
  }
  return out
}

// ---------- Open-Meteo (pronóstico + últimos días) ----------
interface OMResponse {
  current: { temperature_2m: number; relative_humidity_2m: number; weather_code: number; wind_speed_10m: number }
  hourly: { time: string[]; temperature_2m: number[]; precipitation_probability: number[]; weather_code: number[] }
  daily: {
    time: string[]
    temperature_2m_max: number[]
    temperature_2m_min: number[]
    precipitation_sum: number[]
    wind_speed_10m_max: number[]
  }
}

async function fetchOpenMeteo(lat: number, lon: number): Promise<OMResponse> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    `&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m` +
    `&hourly=temperature_2m,precipitation_probability,weather_code` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max` +
    `&past_days=14&forecast_days=8&timezone=America%2FLa_Paz`
  const res = await fetch(url)
  if (!res.ok) throw new Error('Open-Meteo ' + res.status)
  return res.json()
}

export async function getWeather(lat: number, lon: number, maxAgeMs = 30 * 60 * 1000): Promise<Weather> {
  const today = localISO(new Date())
  const key = `wx:${lat.toFixed(2)},${lon.toFixed(2)}:${today}`
  const r = await cached(key, maxAgeMs, async () => {
    const [om, power] = await Promise.all([
      fetchOpenMeteo(lat, lon),
      fetchPower(lat, lon, addDays(today, -30), addDays(today, -1)).catch(() => ({}) as Record<string, PowerDay>),
    ])
    return { om, power }
  })
  const { om, power } = r.value

  const daily: DailyWx[] = om.daily.time.map((date, i) => ({
    date,
    tmax: om.daily.temperature_2m_max[i],
    tmin: om.daily.temperature_2m_min[i],
    rain: om.daily.precipitation_sum[i] ?? 0,
    wind: om.daily.wind_speed_10m_max[i] ?? null,
    soil: null,
    forecast: date > today,
    source: 'Open-Meteo' as const,
  }))
  // El dato observado de la NASA reemplaza al modelo en los días pasados
  for (const d of daily) {
    const p = power[d.date]
    if (!p || d.forecast) continue
    if (p.rain !== null) {
      d.rain = p.rain
      d.source = 'NASA POWER'
    }
    if (p.tmax !== null) d.tmax = p.tmax
    if (p.tmin !== null) d.tmin = p.tmin
    d.soil = p.soil
  }
  const todayIdx = Math.max(0, daily.findIndex((d) => d.date === today))

  const nowKey = `${today}T${pad(new Date().getHours())}:00`
  const start = Math.max(0, om.hourly.time.indexOf(nowKey))
  const hours: HourWx[] = []
  for (let i = start; i < Math.min(start + 5, om.hourly.time.length); i++) {
    hours.push({
      label: i === start ? 'Ahora' : om.hourly.time[i].slice(11, 16),
      temp: om.hourly.temperature_2m[i],
      pop: om.hourly.precipitation_probability[i] ?? 0,
      code: om.hourly.weather_code[i],
    })
  }
  return {
    daily,
    todayIdx,
    now: {
      temp: om.current.temperature_2m,
      code: om.current.weather_code,
      wind: om.current.wind_speed_10m,
      humidity: om.current.relative_humidity_2m,
    },
    hours,
    offline: r.offline,
    fetchedAt: Date.now(),
  }
}

// ---------- Zonas (una sola consulta para varios municipios) ----------
export interface ZonePoint {
  name: string
  lat: number
  lon: number
}
export interface ZoneRain {
  name: string
  rain7: number
  next7: number
  tmaxNext3: number
}

export async function getZonesRain(zones: ZonePoint[]): Promise<ZoneRain[]> {
  const today = localISO(new Date())
  const r = await cached(`zones:${zones.length}:${today}`, 60 * 60 * 1000, async () => {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${zones.map((z) => z.lat.toFixed(3)).join(',')}` +
      `&longitude=${zones.map((z) => z.lon.toFixed(3)).join(',')}` +
      `&daily=precipitation_sum,temperature_2m_max&past_days=7&forecast_days=8&timezone=America%2FLa_Paz`
    const res = await fetch(url)
    if (!res.ok) throw new Error('Open-Meteo ' + res.status)
    const j = await res.json()
    return (Array.isArray(j) ? j : [j]) as { daily: { time: string[]; precipitation_sum: number[]; temperature_2m_max: number[] } }[]
  })
  return r.value.map((z, i) => {
    const t = z.daily.time
    const ti = Math.max(0, t.indexOf(today))
    const sum = (a: number[]) => a.reduce((s, v) => s + (v ?? 0), 0)
    return {
      name: zones[i].name,
      rain7: sum(z.daily.precipitation_sum.slice(Math.max(0, ti - 6), ti + 1)),
      next7: sum(z.daily.precipitation_sum.slice(ti + 1, ti + 8)),
      tmaxNext3: Math.max(...z.daily.temperature_2m_max.slice(ti + 1, ti + 4)),
    }
  })
}

// ---------- Caso de prueba: campaña de verano 2023-2024 ----------
export async function getCampaign(lat: number, lon: number, start: string, end: string): Promise<DailyWx[]> {
  const r = await cached(`camp:${lat.toFixed(2)},${lon.toFixed(2)}:${start}:${end}`, 30 * 86400000, () =>
    fetchPower(lat, lon, start, end),
  )
  const p = r.value
  return Object.keys(p)
    .sort()
    .filter((d) => p[d].rain !== null)
    .map((date) => ({
      date,
      tmax: p[date].tmax ?? 30,
      tmin: p[date].tmin ?? 20,
      rain: p[date].rain ?? 0,
      wind: null,
      soil: p[date].soil,
      forecast: false,
      source: 'NASA POWER' as const,
    }))
}

// ---------- Códigos del tiempo (WMO) ----------
export function wxLabel(code: number): string {
  if (code === 0) return 'Despejado'
  if (code <= 2) return 'Parcialmente nublado'
  if (code === 3) return 'Nublado'
  if (code >= 45 && code <= 48) return 'Neblina'
  if (code >= 51 && code <= 57) return 'Llovizna'
  if (code >= 61 && code <= 67) return 'Lluvia'
  if (code >= 80 && code <= 82) return 'Chubascos'
  if (code >= 95) return 'Tormenta'
  return 'Nublado'
}
export type WxKind = 'sun' | 'partly' | 'cloud' | 'rain' | 'storm'
export function wxKind(code: number): WxKind {
  if (code === 0) return 'sun'
  if (code <= 2) return 'partly'
  if (code >= 95) return 'storm'
  if (code >= 51 && code <= 82) return 'rain'
  return 'cloud'
}

// ---------- Historial largo (analítica y modelo de IA) ----------
export async function getHistory(lat: number, lon: number, nDays: number): Promise<DailyWx[]> {
  const today = localISO(new Date())
  const r = await cached(`hist:${lat.toFixed(2)},${lon.toFixed(2)}:${nDays}:${today}`, 12 * 3600 * 1000, () =>
    fetchPower(lat, lon, addDays(today, -nDays), addDays(today, -1)),
  )
  const p = r.value
  return Object.keys(p)
    .sort()
    .filter((d) => p[d].rain !== null && p[d].tmax !== null)
    .map((date) => ({
      date,
      tmax: p[date].tmax ?? 30,
      tmin: p[date].tmin ?? 20,
      rain: p[date].rain ?? 0,
      wind: null,
      soil: p[date].soil,
      forecast: false,
      source: 'NASA POWER' as const,
    }))
}
