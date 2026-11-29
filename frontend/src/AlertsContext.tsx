import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useApp } from './AppContext'
import { tgEnviar, API_URL } from './data/ia'
import { loadEvents, loadPrefs, saveEvents, savePrefs, scanFields, showSystemNotification, type AlertEvent, type AlertPrefs } from './lib/alerts'
import { playAlert, unlockAudio, vibrate } from './lib/sound'

interface Ctx {
  events: AlertEvent[]
  unread: number
  prefs: AlertPrefs
  setPrefs: (p: AlertPrefs) => void
  lastCheck: number | null
  checking: boolean
  banner: AlertEvent | null
  dismissBanner: () => void
  checkNow: () => Promise<void>
  markAllRead: () => void
  clear: () => void
  simulate: (level: 'red' | 'yellow') => void
}

const C = createContext<Ctx | null>(null)
export const useAlerts = () => {
  const c = useContext(C)
  if (!c) throw new Error('useAlerts fuera del proveedor')
  return c
}

export function AlertsProvider({ children }: { children: ReactNode }) {
  const { uid, fields, profile } = useApp()
  const [events, setEvents] = useState<AlertEvent[]>([])
  const [prefs, setPrefsState] = useState<AlertPrefs>(() => loadPrefs(''))
  const [lastCheck, setLastCheck] = useState<number | null>(null)
  const [checking, setChecking] = useState(false)
  const [banner, setBanner] = useState<AlertEvent | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const busy = useRef(false)

  useEffect(() => {
    unlockAudio()
  }, [])
  useEffect(() => {
    if (!uid) {
      setEvents([])
      return
    }
    setEvents(loadEvents(uid))
    setPrefsState(loadPrefs(uid))
  }, [uid])

  const setPrefs = useCallback(
    (p: AlertPrefs) => {
      setPrefsState(p)
      if (uid) savePrefs(uid, p)
    },
    [uid],
  )

  /** Suena, vibra, muestra el aviso en pantalla y en el sistema, y envía a Telegram si está conectado. */
  const deliver = useCallback(
    (fresh: AlertEvent[]) => {
      if (!fresh.length || !uid) return
      setEvents((prev) => {
        const next = [...fresh, ...prev].slice(0, 60)
        saveEvents(uid, next)
        return next
      })
      const top = fresh.find((e) => e.level === 'red') ?? fresh[0]
      setBanner(top)
      window.setTimeout(() => setBanner((b) => (b?.id === top.id ? null : b)), 9000)
      const urgency = fresh.some((e) => e.level === 'red') ? 'red' : 'yellow'
      if (prefs.sound) playAlert(urgency, prefs.volume)
      if (prefs.vibrate) vibrate(urgency)
      if (prefs.system) fresh.slice(0, 3).forEach((e) => void showSystemNotification(e))
      const n = profile?.notify
      if (API_URL && n?.riesgoAlto && n.code) {
        fresh.filter((e) => e.level === 'red').slice(0, 3).forEach((e) => void tgEnviar(n.code, `AgroClima · ${e.place}\n${e.title}\n${e.text}\nApoyo a la decisión: consulta a tu técnico.`).catch(() => undefined))
      }
    },
    [uid, prefs, profile],
  )

  const checkNow = useCallback(async () => {
    if (!uid || busy.current || !fields.length) {
      setLastCheck(Date.now())
      return
    }
    busy.current = true
    setChecking(true)
    try {
      deliver(await scanFields(uid, fields, prefs))
    } finally {
      setLastCheck(Date.now())
      setChecking(false)
      busy.current = false
    }
  }, [uid, fields, prefs, deliver])

  // Monitoreo continuo mientras la app esté abierta (también en segundo plano en el celular)
  useEffect(() => {
    if (!uid || !fields.length) return
    void checkNow()
    timer.current = window.setInterval(() => void checkNow(), Math.max(2, prefs.intervalMin) * 60 * 1000)
    const onVis = () => document.visibilityState === 'visible' && void checkNow()
    const onOnline = () => void checkNow()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('online', onOnline)
    return () => {
      window.clearInterval(timer.current)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('online', onOnline)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, fields.length, prefs.intervalMin, prefs.sensitivity])

  const value = useMemo<Ctx>(
    () => ({
      events,
      unread: events.filter((e) => !e.read).length,
      prefs,
      setPrefs,
      lastCheck,
      checking,
      banner,
      dismissBanner: () => setBanner(null),
      checkNow,
      markAllRead: () =>
        setEvents((p) => {
          const n = p.map((e) => ({ ...e, read: true }))
          if (uid) saveEvents(uid, n)
          return n
        }),
      clear: () => {
        setEvents([])
        if (uid) saveEvents(uid, [])
      },
      simulate: (level) =>
        deliver([
          {
            id: `sim|${Date.now()}`,
            ts: Date.now(),
            place: fields[0]?.name ?? 'Tu lote',
            level,
            title: level === 'red' ? 'Lluvia fuerte en las próximas horas' : 'Atención: baja la humedad del suelo',
            text: level === 'red' ? 'Se prevén más de 30 mm en 3 horas. Pospón aplicaciones y revisa el drenaje.' : 'El agua en las raíces bajó de 40 %. Vigila el cultivo.',
            read: false,
          },
        ]),
    }),
    [events, prefs, setPrefs, lastCheck, checking, banner, checkNow, uid, fields, deliver],
  )

  return <C.Provider value={value}>{children}</C.Provider>
}
