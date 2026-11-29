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
import { newId, store } from './data/store'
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
      hydrate(demoUid, { name: '', email: '' })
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

  const seedDemo = async (role: Role) => {
    const id = 'demo-' + role
    const du = DEMO_USERS.find((d) => d.role === role)!
    // La cuenta de prueba conserva sus datos entre ingresos: solo se siembra la primera vez
    if (await store.getProfile(id)) return
    const ms = munis.length ? munis : (await loadMunicipios()).features
    const p: Profile = { uid: id, name: du.name, email: du.email, role, municipio: 'San Julián', createdAt: Date.now() - (role === 'productor' ? 9 : role === 'tecnico' ? 21 : 33) * 86400000 }
    await store.saveProfile(p)
    const ago = (d: number) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 10)
    const seeds: Record<Role, { name: string; muni: string; das: number; ha: number; client?: string }[]> = {
      productor: [
        { name: 'Lote Norte', muni: 'San Julián', das: 52, ha: 120 },
        { name: 'Lote Sur', muni: 'San Julián', das: 18, ha: 80 },
      ],
      tecnico: [
        { name: 'Lote Don Pedro', muni: 'San Julián', das: 52, ha: 120, client: 'Pedro Mamani' },
        { name: 'Lote Cooperativa', muni: 'Cuatro Cañadas', das: 85, ha: 200, client: 'Coop. Cuatro Cañadas' },
        { name: 'Lote Rojas', muni: 'Pailón', das: 112, ha: 60, client: 'Familia Rojas' },
        { name: 'Lote Yapacaní', muni: 'Yapacaní', das: 28, ha: 90, client: 'Luis Quispe' },
      ],
      acopio: [],
      admin: [],
    }
    const created: Field[] = []
    for (const s of seeds[role]) {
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
      await store.saveField(id, f)
    }
    if (created[0]) {
      await store.saveLog(id, { id: newId(), fieldId: created[0].id, type: 'siembra', date: ago(52), text: 'Siembra directa, variedad intacta', createdAt: Date.now() - 52 * 86400000 })
      await store.saveLog(id, { id: newId(), fieldId: created[0].id, type: 'aplicacion', date: ago(20), text: 'Herbicida post-emergente, 2 L/ha', createdAt: Date.now() - 20 * 86400000 })
    }
  }

  const demoLogin = async (role: Role) => {
    const id = 'demo-' + role
    localStorage.setItem('agro:demo-uid', id)
    const du = DEMO_USERS.find((d) => d.role === role)!
    if (role === 'admin') {
      // El administrador de prueba ve a los otros tres usuarios de prueba
      for (const r of ['productor', 'tecnico', 'acopio'] as Role[]) await seedDemo(r)
    }
    await seedDemo(role)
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
