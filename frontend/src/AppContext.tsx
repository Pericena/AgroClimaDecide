import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { auth, firebaseReady } from './firebase'
import { isDemo, newId, store } from './data/store'
import { loadMunicipios, type MuniFeature } from './data/municipios'
import type { Field, LogEntry, Profile, Role } from './types'

interface Ctx {
  ready: boolean
  uid: string | null
  profile: Profile | null
  needsProfile: boolean
  fields: Field[]
  logs: LogEntry[]
  munis: MuniFeature[]
  toast: string | null
  say: (m: string) => void
  register: (email: string, pass: string, name: string) => Promise<void>
  login: (email: string, pass: string) => Promise<void>
  google: () => Promise<void>
  demo: (role?: Role) => Promise<void>
  logout: () => Promise<void>
  patchProfile: (patch: Partial<Profile>) => Promise<void>
  completeProfile: (p: { name: string; role: Role; municipio: string }) => Promise<void>
  addField: (f: Omit<Field, 'id' | 'createdAt' | 'crop'>) => Promise<Field>
  removeField: (id: string) => Promise<void>
  addLog: (l: Omit<LogEntry, 'id' | 'createdAt'>) => Promise<void>
}

export const DEMO_USERS: { email: string; pass: string; role: Role; name: string; title: string }[] = [
  { email: 'productor@agroclima.bo', pass: 'Agro2026!', role: 'productor', name: 'Carlos Mamani', title: 'Productor' },
  { email: 'tecnico@agroclima.bo', pass: 'Agro2026!', role: 'tecnico', name: 'Ana Rojas', title: 'Técnica de cooperativa' },
  { email: 'acopio@agroclima.bo', pass: 'Agro2026!', role: 'acopio', name: 'Acopio Oriente', title: 'Acopio / agroindustria' },
  { email: 'admin@agroclima.bo', pass: 'Agro2026!', role: 'admin', name: 'Administración AgroClima', title: 'Administrador' },
]

const AppCtx = createContext<Ctx | null>(null)
export const useApp = () => {
  const c = useContext(AppCtx)
  if (!c) throw new Error('useApp fuera del proveedor')
  return c
}

export const authMessage = (e: unknown): string => {
  const code = (e as { code?: string })?.code ?? ''
  const map: Record<string, string> = {
    'auth/invalid-credential': 'Correo o contraseña incorrectos.',
    'auth/wrong-password': 'Correo o contraseña incorrectos.',
    'auth/user-not-found': 'No existe una cuenta con ese correo.',
    'auth/email-already-in-use': 'Ese correo ya tiene una cuenta. Inicia sesión.',
    'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
    'auth/invalid-email': 'El correo no es válido.',
    'auth/operation-not-allowed': 'Este método no está activado en Firebase Authentication.',
    'auth/popup-closed-by-user': 'Se cerró la ventana de Google.',
    'auth/network-request-failed': 'Sin conexión. Revisa tu internet.',
  }
  return map[code] ?? 'No se pudo completar la acción. Intenta de nuevo.'
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [uid, setUid] = useState<string | null>(null)
  const [authInfo, setAuthInfo] = useState<{ name: string; email: string } | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [fields, setFields] = useState<Field[]>([])
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [munis, setMunis] = useState<MuniFeature[]>([])
  const [toast, setToast] = useState<string | null>(null)

  const say = useCallback((m: string) => {
    setToast(m)
    setTimeout(() => setToast(null), 3500)
  }, [])

  useEffect(() => {
    loadMunicipios().then((c) => setMunis(c.features))
  }, [])

  const hydrate = useCallback(async (id: string, info: { name: string; email: string }) => {
    setAuthInfo(info)
    const [p, f, l] = await Promise.all([store.getProfile(id), store.listFields(id), store.listLogs(id)])
    setProfile(p)
    setFields(f.sort((a, b) => a.createdAt - b.createdAt))
    setLogs(l.sort((a, b) => b.createdAt - a.createdAt))
    setUid(id)
    setReady(true)
  }, [])

  useEffect(() => {
    const demoUid = localStorage.getItem('agro:demo-uid')
    if (demoUid) {
      // Si cambió la versión de los datos de ejemplo, se vuelven a llenar antes de cargar la sesión
      const role = demoUid.slice(5) as Role
      void (async () => {
        if (DEMO_USERS.some((d) => d.role === role)) await prepareDemo(role)
        await hydrate(demoUid, { name: '', email: '' })
      })()
      return
    }
    if (!auth || !firebaseReady) {
      setReady(true)
      return
    }
    return onAuthStateChanged(auth, (u) => {
      if (u) void hydrate(u.uid, { name: u.displayName ?? '', email: u.email ?? '' })
      else {
        setUid(null)
        setProfile(null)
        setFields([])
        setLogs([])
        setReady(true)
      }
    })
  }, [hydrate])

  const requireAuth = () => {
    if (!auth) throw new Error('Firebase no está configurado.')
    return auth
  }

  // ---------------------------------------------------------------------------------
  // Datos de ejemplo para las cuentas de prueba. Son ficticios y solo viven en este navegador.
  // SEED_VERSION: al subirla, las cuentas de prueba existentes se vuelven a llenar con los datos nuevos.
  // ---------------------------------------------------------------------------------
  const SEED_VERSION = 'v3'
  type SeedField = { name: string; muni: string; das: number; ha: number; client?: string }
  type SeedLog = { f: number; type: LogEntry['type']; ago: number; text: string }
  const SEEDS: Record<'productor' | 'tecnico', { fields: SeedField[]; logs: SeedLog[] }> = {
    productor: {
      fields: [
        { name: 'Lote Norte', muni: 'San Julián', das: 52, ha: 120 },
        { name: 'Lote Sur', muni: 'San Julián', das: 18, ha: 80 },
        { name: 'Lote Río', muni: 'Cuatro Cañadas', das: 96, ha: 60 },
      ],
      logs: [
        { f: 0, type: 'siembra', ago: 52, text: 'Siembra directa sobre rastrojo de maíz, 55 kg/ha' },
        { f: 0, type: 'aplicacion', ago: 30, text: 'Herbicida post-emergente, 2 L/ha, aplicado temprano en la mañana' },
        { f: 0, type: 'aplicacion', ago: 14, text: 'Fungicida preventivo, 0,4 L/ha' },
        { f: 1, type: 'siembra', ago: 18, text: 'Siembra directa, variedad de ciclo medio' },
        { f: 1, type: 'nota', ago: 9, text: 'Emergencia pareja, sin faltantes visibles' },
        { f: 2, type: 'siembra', ago: 96, text: 'Siembra en la primera ventana de lluvias' },
        { f: 2, type: 'aplicacion', ago: 40, text: 'Control de chinches, 0,3 L/ha' },
        { f: 2, type: 'nota', ago: 5, text: 'Se acerca la madurez; coordinar la cosecha con el acopio' },
      ],
    },
    tecnico: {
      fields: [
        { name: 'Lote Don Pedro', muni: 'San Julián', das: 52, ha: 120, client: 'Pedro Mamani' },
        { name: 'Lote Cooperativa', muni: 'Cuatro Cañadas', das: 85, ha: 200, client: 'Coop. Cuatro Cañadas' },
        { name: 'Lote Rojas', muni: 'Pailón', das: 112, ha: 60, client: 'Familia Rojas' },
        { name: 'Lote Yapacaní', muni: 'Yapacaní', das: 28, ha: 90, client: 'Luis Quispe' },
        { name: 'Lote Warnes', muni: 'Warnes', das: 8, ha: 150, client: 'Agro Sur SRL' },
        { name: 'Lote Vaca', muni: 'Pailón', das: 70, ha: 90, client: 'Hnos. Vaca' },
      ],
      logs: [
        { f: 0, type: 'nota', ago: 20, text: 'Visita técnica: buen estado sanitario' },
        { f: 1, type: 'aplicacion', ago: 25, text: 'Recomendada aplicación de fungicida, ejecutada por el productor' },
        { f: 2, type: 'cosecha', ago: 2, text: 'Inicio de cosecha en la parte alta del lote' },
        { f: 3, type: 'siembra', ago: 28, text: 'Siembra acompañada; humedad de suelo adecuada' },
        { f: 4, type: 'siembra', ago: 8, text: 'Siembra directa, 58 kg/ha' },
        { f: 5, type: 'nota', ago: 12, text: 'Se sugiere vigilar el drenaje en la zona baja' },
      ],
    },
  }

  // Usuarios de ejemplo que solo ve el administrador (no se pueden usar para entrar)
  const EXTRAS: { name: string; email: string; role: Role; muni: string; days: number; lots: SeedField[] }[] = [
    { name: 'María Quispe', email: 'maria.quispe@ejemplo.bo', role: 'productor', muni: 'Yapacaní', days: 41, lots: [{ name: 'Lote Esperanza', muni: 'Yapacaní', das: 35, ha: 70 }] },
    { name: 'Jorge Rivero', email: 'jorge.rivero@ejemplo.bo', role: 'productor', muni: 'Cotoca', days: 37, lots: [{ name: 'Lote Central', muni: 'Cotoca', das: 62, ha: 45 }, { name: 'Lote Camino', muni: 'Cotoca', das: 20, ha: 30 }] },
    { name: 'Rosa Choque', email: 'rosa.choque@ejemplo.bo', role: 'productor', muni: 'Okinawa Uno', days: 30, lots: [{ name: 'Lote Okinawa 1', muni: 'Okinawa Uno', das: 78, ha: 110 }] },
    { name: 'Carlos Egüez', email: 'carlos.eguez@ejemplo.bo', role: 'productor', muni: 'Montero', days: 26, lots: [{ name: 'Lote Norte M.', muni: 'Montero', das: 100, ha: 95 }] },
    { name: 'Lucía Terrazas', email: 'lucia.terrazas@ejemplo.bo', role: 'tecnico', muni: 'San Julián', days: 24, lots: [{ name: 'Lote Asociación A', muni: 'San Julián', das: 44, ha: 140, client: 'Asoc. Productores A' }, { name: 'Lote Asociación B', muni: 'San Julián', das: 60, ha: 85, client: 'Asoc. Productores A' }] },
    { name: 'Pablo Mendoza', email: 'pablo.mendoza@ejemplo.bo', role: 'tecnico', muni: 'Warnes', days: 15, lots: [{ name: 'Lote Mendoza', muni: 'Warnes', das: 15, ha: 200, client: 'Finca Los Cedros' }] },
    { name: 'Agroindustrial Oriente', email: 'compras@oriente.ejemplo.bo', role: 'acopio', muni: 'Montero', days: 12, lots: [] },
    { name: 'Centro de Acopio Norte', email: 'acopio@norte.ejemplo.bo', role: 'acopio', muni: 'San Julián', days: 6, lots: [] },
  ]

  const ago = (d: number) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 10)

  const saveFields = async (uid: string, lots: SeedField[], ms: typeof munis) => {
    const created: Field[] = []
    for (const s of lots) {
      const muni = ms.find((m) => m.properties.municipio === s.muni)
      if (!muni) continue
      const f: Field = {
        id: newId(),
        name: s.name,
        municipio: s.muni,
        lat: muni.properties.lat,
        lon: muni.properties.lon,
        crop: 'soja',
        sowingDate: ago(s.das),
        areaHa: s.ha,
        client: s.client,
        createdAt: Date.now() + created.length,
      }
      created.push(f)
      await store.saveField(uid, f)
    }
    return created
  }

  const seedDemo = async (role: Role) => {
    const id = 'demo-' + role
    const du = DEMO_USERS.find((d) => d.role === role)!
    // La cuenta de prueba conserva sus datos entre ingresos: solo se vuelve a llenar si cambia la versión
    if ((await store.getProfile(id)) && localStorage.getItem('agro:seedver:' + id) === SEED_VERSION) return
    if (isDemo(id)) {
      ;['fields', 'logs', 'alerts', 'alertseen'].forEach((k) => localStorage.removeItem(`agro:${k}:${id}`))
    }
    const ms = munis.length ? munis : (await loadMunicipios()).features
    await store.saveProfile({ uid: id, name: du.name, email: du.email, role, municipio: 'San Julián', createdAt: Date.now() - (role === 'productor' ? 40 : role === 'tecnico' ? 55 : role === 'acopio' ? 33 : 90) * 86400000 })
    if (role === 'productor' || role === 'tecnico') {
      const seed = SEEDS[role]
      const created = await saveFields(id, seed.fields, ms)
      for (const l of seed.logs) {
        const f = created[l.f]
        if (!f) continue
        await store.saveLog(id, { id: newId(), fieldId: f.id, type: l.type, date: ago(l.ago), text: l.text, createdAt: Date.now() - l.ago * 86400000 })
      }
    }
    localStorage.setItem('agro:seedver:' + id, SEED_VERSION)
  }

  const seedExtras = async () => {
    if (localStorage.getItem('agro:seedver:extras') === SEED_VERSION) return
    const ms = munis.length ? munis : (await loadMunicipios()).features
    for (let i = 0; i < EXTRAS.length; i++) {
      const e = EXTRAS[i]
      const id = `demo-extra-${i + 1}`
      ;['fields', 'logs'].forEach((k) => localStorage.removeItem(`agro:${k}:${id}`))
      await store.saveProfile({ uid: id, name: e.name, email: e.email, role: e.role, municipio: e.muni, createdAt: Date.now() - e.days * 86400000 })
      const created = await saveFields(id, e.lots, ms)
      const texts = ['Siembra registrada', 'Aplicación de herbicida', 'Revisión de humedad del suelo', 'Aplicación de fungicida']
      const types: LogEntry['type'][] = ['siembra', 'aplicacion', 'nota', 'aplicacion']
      for (let k = 0; k < created.length * 2; k++) {
        const f = created[k % created.length]
        await store.saveLog(id, { id: newId(), fieldId: f.id, type: types[(i + k) % 4], date: ago(3 + i * 2 + k * 4), text: texts[(i + k) % 4], createdAt: Date.now() - (3 + i * 2 + k * 4) * 86400000 })
      }
    }
    localStorage.setItem('agro:seedver:extras', SEED_VERSION)
  }

  const prepareDemo = async (role: Role) => {
    if (role === 'admin') {
      // El administrador de prueba ve a los otros usuarios de prueba y a los de ejemplo
      for (const r of ['productor', 'tecnico', 'acopio'] as Role[]) await seedDemo(r)
      await seedExtras()
    }
    await seedDemo(role)
  }

  const demoLogin = async (role: Role) => {
    const id = 'demo-' + role
    localStorage.setItem('agro:demo-uid', id)
    const du = DEMO_USERS.find((d) => d.role === role)!
    await prepareDemo(role)
    await hydrate(id, { name: du.name, email: du.email })
  }

  const value = useMemo<Ctx>(
    () => ({
      ready,
      uid,
      profile,
      needsProfile: Boolean(uid) && !profile,
      fields,
      logs,
      munis,
      toast,
      say,
      async register(email, pass, name) {
        const a = requireAuth()
        const cred = await createUserWithEmailAndPassword(a, email, pass)
        if (name) await updateProfile(cred.user, { displayName: name })
        setAuthInfo({ name, email })
      },
      async login(email, pass) {
        const u = DEMO_USERS.find((d) => d.email === email.toLowerCase() && d.pass === pass)
        if (u) return demoLogin(u.role)
        if (DEMO_USERS.some((d) => d.email === email.toLowerCase())) {
          throw Object.assign(new Error('bad'), { code: 'auth/invalid-credential' })
        }
        await signInWithEmailAndPassword(requireAuth(), email, pass)
      },
      async google() {
        await signInWithPopup(requireAuth(), new GoogleAuthProvider())
      },
      demo: (role = 'tecnico') => demoLogin(role),
      async patchProfile(patch) {
        if (!profile) return
        const p = { ...profile, ...patch }
        const warn = await store.saveProfile(p)
        setProfile(p)
        say(warn ?? 'Cambios guardados')
      },
      async logout() {
        localStorage.removeItem('agro:demo-uid')
        if (auth) await signOut(auth)
        setUid(null)
        setProfile(null)
        setFields([])
        setLogs([])
      },
      async completeProfile({ name, role, municipio }) {
        if (!uid) return
        const p: Profile = {
          uid,
          name: name || authInfo?.name || 'Usuario',
          email: authInfo?.email ?? '',
          role,
          municipio,
          createdAt: Date.now(),
        }
        const warn = await store.saveProfile(p)
        setProfile(p)
        if (warn) say(warn)
      },
      async addField(f) {
        if (!uid) throw new Error('Sin sesión')
        const field: Field = { ...f, id: newId(), crop: 'soja', createdAt: Date.now() }
        const warn = await store.saveField(uid, field)
        setFields((x) => [...x, field])
        if (warn) say(warn)
        return field
      },
      async removeField(id) {
        if (!uid) return
        await store.deleteField(uid, id)
        setFields((x) => x.filter((f) => f.id !== id))
      },
      async addLog(l) {
        if (!uid) return
        const entry: LogEntry = { ...l, id: newId(), createdAt: Date.now() }
        const warn = await store.saveLog(uid, entry)
        setLogs((x) => [entry, ...x])
        if (warn) say(warn)
        else say('Registro guardado en tu campaña')
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, uid, profile, fields, logs, munis, toast, authInfo, say, hydrate],
  )

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}
