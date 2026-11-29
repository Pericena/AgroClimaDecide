import { getWeather, wxKind } from '../data/climate'
import { evaluate } from '../data/rules'
import type { Field, Level } from '../types'

export interface AlertEvent {
  id: string
  ts: number
  fieldId?: string
  place: string
  level: Level
  title: string
  text: string
  read: boolean
}

export interface AlertPrefs {
  sound: boolean
  volume: number // 0..1
  vibrate: boolean
  system: boolean // notificación del sistema (celular)
  intervalMin: number
  sensitivity: 'normal' | 'alta' // alta: también avisa en amarillo
}

export const DEFAULT_PREFS: AlertPrefs = { sound: true, volume: 0.6, vibrate: true, system: true, intervalMin: 10, sensitivity: 'normal' }

const key = (uid: string, k: string) => `agro:${k}:${uid}`
export function loadPrefs(uid: string): AlertPrefs {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(key(uid, 'alertprefs')) ?? '{}') }
  } catch {
    return DEFAULT_PREFS
  }
}
export const savePrefs = (uid: string, p: AlertPrefs) => localStorage.setItem(key(uid, 'alertprefs'), JSON.stringify(p))
export function loadEvents(uid: string): AlertEvent[] {
  try {
    return JSON.parse(localStorage.getItem(key(uid, 'alerts')) ?? '[]')
  } catch {
    return []
  }
}
export const saveEvents = (uid: string, e: AlertEvent[]) => localStorage.setItem(key(uid, 'alerts'), JSON.stringify(e.slice(0, 60)))
const loadSeen = (uid: string): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(key(uid, 'alertseen')) ?? '{}')
  } catch {
    return {}
  }
}
const saveSeen = (uid: string, s: Record<string, number>) => {
  const cut = Date.now() - 3 * 86400000
  localStorage.setItem(key(uid, 'alertseen'), JSON.stringify(Object.fromEntries(Object.entries(s).filter(([, t]) => t > cut))))
}

/**
 * Revisa todos los lotes con el clima más reciente y devuelve las alertas NUEVAS
 * (las que no se habían avisado hoy con ese mismo nivel).
 */
export async function scanFields(uid: string, fields: Field[], prefs: AlertPrefs): Promise<AlertEvent[]> {
  const seen = loadSeen(uid)
  const out: AlertEvent[] = []
  const today = new Date().toISOString().slice(0, 10)
  const min: Level = prefs.sensitivity === 'alta' ? 'yellow' : 'red'
  const ok = (l: Level) => l === 'red' || (min === 'yellow' && l === 'yellow')

  await Promise.all(
    fields.map(async (f) => {
      let wx
      try {
        wx = await getWeather(f.lat, f.lon, Math.max(2, prefs.intervalMin - 1) * 60 * 1000)
      } catch {
        return
      }
      const ev = evaluate(wx.daily, wx.todayIdx, f.sowingDate)
      const items: { kind: string; level: Level; title: string; text: string }[] = []

      // Lluvia en las próximas horas (pronóstico por hora)
      const soon = wx.hours.slice(0, 4).filter((h) => h.pop >= 70 && ['rain', 'storm'].includes(wxKind(h.code)))
      if (soon.length) items.push({ kind: 'lluvia-horas', level: 'yellow', title: 'Lluvia en las próximas horas', text: `Probabilidad de lluvia de ${Math.max(...soon.map((h) => h.pop))} % a las ${soon[0].label === 'Ahora' ? 'próximas horas' : soon[0].label}. Si pensabas aplicar un producto, conviene esperar.` })
      ev.alerts.forEach((a) => items.push({ kind: a.id, level: a.level, title: a.label, text: a.text }))
      ev.decisions.forEach((d) => {
        if (d.id === 'aplicar' || d.id === 'cosechar') items.push({ kind: d.id, level: d.level, title: `${d.label}: ${d.headline}`, text: d.why[0] ?? d.tip })
      })

      items.filter((i) => ok(i.level)).forEach((i) => {
        const sig = `${f.id}|${i.kind}|${i.level}|${today}`
        if (seen[sig]) return
        seen[sig] = Date.now()
        out.push({ id: sig + '|' + Date.now(), ts: Date.now(), fieldId: f.id, place: f.name, level: i.level, title: i.title, text: i.text, read: false })
      })
    }),
  )
  saveSeen(uid, seen)
  return out.sort((a, b) => (a.level === 'red' ? -1 : 1) - (b.level === 'red' ? -1 : 1))
}

// ---------- Notificación del sistema (aparece en la pantalla del celular) ----------
export const notifSupported = () => 'Notification' in window
export const notifPermission = (): NotificationPermission | 'unsupported' => (notifSupported() ? Notification.permission : 'unsupported')

export async function askPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notifSupported()) return 'unsupported'
  return Notification.requestPermission()
}

export async function showSystemNotification(e: Pick<AlertEvent, 'title' | 'text' | 'place' | 'level' | 'id'>) {
  if (notifPermission() !== 'granted') return false
  const options: NotificationOptions & { vibrate?: number[] } = {
    body: `${e.place}: ${e.text}`,
    icon: `${import.meta.env.BASE_URL}icon-192.png`,
    badge: `${import.meta.env.BASE_URL}icon-192.png`,
    tag: e.id.split('|').slice(0, 3).join('|'),
    vibrate: e.level === 'red' ? [250, 120, 250, 120, 400] : [200, 100, 200],
    requireInteraction: e.level === 'red',
    data: { url: `${import.meta.env.BASE_URL}app/` },
  }
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) await reg.showNotification(`AgroClima · ${e.title}`, options)
    else new Notification(`AgroClima · ${e.title}`, options)
    return true
  } catch {
    try {
      new Notification(`AgroClima · ${e.title}`, options)
      return true
    } catch {
      return false
    }
  }
}
