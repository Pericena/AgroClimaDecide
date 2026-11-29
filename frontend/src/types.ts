export type Role = 'productor' | 'tecnico' | 'acopio' | 'admin'

export interface NotifyPrefs {
  telegram?: string // @usuario (solo para identificarte; Telegram exige conectar el chat con el bot)
  phone?: string
  code: string // código secreto que vincula tu chat de Telegram con tu cuenta
  riesgoAlto: boolean
  resumen: boolean
}

export interface Profile {
  uid: string
  name: string
  email: string
  role: Role
  municipio: string
  createdAt: number
  notify?: NotifyPrefs
}

export interface Field {
  id: string
  name: string
  municipio: string
  lat: number
  lon: number
  crop: 'soja'
  sowingDate?: string // YYYY-MM-DD
  areaHa?: number
  client?: string // útil para técnicos que atienden varios productores
  owner?: string // solo lo completa el panel de administración
  createdAt: number
}

export type LogType = 'siembra' | 'aplicacion' | 'cosecha' | 'nota'

export interface LogEntry {
  id: string
  fieldId?: string
  type: LogType
  text: string
  date: string
  createdAt: number
}

export interface DailyWx {
  date: string
  tmax: number
  tmin: number
  rain: number
  wind: number | null
  soil: number | null // GWETROOT 0..1 (humedad de la zona radicular)
  forecast: boolean
  source: 'NASA POWER' | 'Open-Meteo'
}

export interface HourWx {
  label: string
  temp: number
  pop: number
  code: number
}

export interface Weather {
  daily: DailyWx[]
  todayIdx: number
  now: { temp: number; code: number; wind: number; humidity: number }
  hours: HourWx[]
  offline: boolean
  fetchedAt: number
}

export type Level = 'green' | 'yellow' | 'red' | 'na'

export interface Decision {
  id: 'sembrar' | 'aplicar' | 'cosechar'
  label: string
  level: Level
  headline: string
  why: string[]
  tip: string
}

export interface AlertItem {
  id: 'deficit' | 'exceso' | 'calor'
  label: string
  level: Level
  text: string
}

export interface Stage {
  id: string
  name: string
  from: number
  to: number
  need: number // mm/semana (supuesto agronómico ajustable)
}

export interface Evaluation {
  das?: number
  stage: Stage | null
  daysToHarvest?: number
  metrics: {
    rain7: number
    rainNext3: number
    rainNext7: number
    soil: number | null
    tmaxNext3: number
    dryDays: number
  }
  alerts: AlertItem[]
  decisions: Decision[]
  overall: Level
  headline: string
}
