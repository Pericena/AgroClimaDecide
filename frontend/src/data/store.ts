import { get, ref, remove, set } from 'firebase/database'
import { db } from '../firebase'
import type { Field, LogEntry, Profile } from '../types'

/**
 * Persistencia: Firebase Realtime Database + espejo local.
 * - Con sesión real: se escribe en Firebase y en localStorage (sirve sin conexión).
 * - Modo demo (uid "demo-*"): solo localStorage.
 * Si Firebase rechaza (reglas) o no hay red, la app sigue funcionando con el espejo local.
 */
export const isDemo = (uid: string) => uid.startsWith('demo-')

const lsGet = <T>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem('agro:' + k)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}
const lsSet = (k: string, v: unknown) => localStorage.setItem('agro:' + k, JSON.stringify(v))

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

type Dict<T> = Record<string, T>

async function readList<T>(uid: string, node: 'fields' | 'logs'): Promise<T[]> {
  const local = lsGet<Dict<T>>(`${node}:${uid}`, {})
  if (!isDemo(uid) && db) {
    try {
      const snap = await get(ref(db, `${node}/${uid}`))
      const remote = (snap.val() ?? {}) as Dict<T>
      lsSet(`${node}:${uid}`, remote)
      return Object.values(remote)
    } catch (e) {
      console.warn('Firebase (lectura) no disponible, uso copia local:', e)
    }
  }
  return Object.values(local)
}

async function writeItem<T extends { id: string }>(uid: string, node: 'fields' | 'logs', item: T): Promise<string | null> {
  const local = lsGet<Dict<T>>(`${node}:${uid}`, {})
  local[item.id] = item
  lsSet(`${node}:${uid}`, local)
  if (!isDemo(uid) && db) {
    try {
      await set(ref(db, `${node}/${uid}/${item.id}`), item)
    } catch (e) {
      console.warn('Firebase (escritura):', e)
      return 'No se pudo sincronizar con Firebase; se guardó en este dispositivo.'
    }
  }
  return null
}

export interface AllData {
  profiles: Profile[]
  fields: Field[]
  logs: (LogEntry & { uid: string })[]
}

/** Solo para el administrador: lee los datos de todos los usuarios. */
async function listAll(uid: string): Promise<AllData> {
  const out: AllData = { profiles: [], fields: [], logs: [] }
  if (isDemo(uid)) {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) ?? ''
      if (!k.startsWith('agro:profile:demo-')) continue
      const u = k.slice('agro:profile:'.length)
      const p = lsGet<Profile | null>(`profile:${u}`, null)
      if (p) out.profiles.push(p)
      Object.values(lsGet<Dict<Field>>(`fields:${u}`, {})).forEach((f) => out.fields.push({ ...f, owner: u } as Field))
      Object.values(lsGet<Dict<LogEntry>>(`logs:${u}`, {})).forEach((l) => out.logs.push({ ...l, uid: u }))
    }
    return out
  }
  if (!db) return out
  const [users, fields, logs] = await Promise.all([get(ref(db, 'users')), get(ref(db, 'fields')), get(ref(db, 'logs'))])
  out.profiles = Object.values((users.val() ?? {}) as Dict<Profile>)
  Object.entries((fields.val() ?? {}) as Dict<Dict<Field>>).forEach(([u, d]) => Object.values(d).forEach((f) => out.fields.push({ ...f, owner: u } as Field)))
  Object.entries((logs.val() ?? {}) as Dict<Dict<LogEntry>>).forEach(([u, d]) => Object.values(d).forEach((l) => out.logs.push({ ...l, uid: u })))
  return out
}

export const store = {
  listAll,
  async getProfile(uid: string): Promise<Profile | null> {
    if (!isDemo(uid) && db) {
      try {
        const snap = await get(ref(db, `users/${uid}`))
        if (snap.exists()) {
          lsSet(`profile:${uid}`, snap.val())
          return snap.val() as Profile
        }
        return null
      } catch (e) {
        console.warn('Firebase (perfil) no disponible, uso copia local:', e)
      }
    }
    return lsGet<Profile | null>(`profile:${uid}`, null)
  },
  async saveProfile(p: Profile): Promise<string | null> {
    lsSet(`profile:${p.uid}`, p)
    if (!isDemo(p.uid) && db) {
      try {
        await set(ref(db, `users/${p.uid}`), p)
      } catch (e) {
        console.warn('Firebase (perfil):', e)
        return 'No se pudo sincronizar el perfil con Firebase; se guardó en este dispositivo.'
      }
    }
    return null
  },
  listFields: (uid: string) => readList<Field>(uid, 'fields'),
  saveField: (uid: string, f: Field) => writeItem(uid, 'fields', f),
  async deleteField(uid: string, id: string) {
    const local = lsGet<Dict<Field>>(`fields:${uid}`, {})
    delete local[id]
    lsSet(`fields:${uid}`, local)
    if (!isDemo(uid) && db) await remove(ref(db, `fields/${uid}/${id}`)).catch(() => undefined)
  },
  listLogs: (uid: string) => readList<LogEntry>(uid, 'logs'),
  saveLog: (uid: string, l: LogEntry) => writeItem(uid, 'logs', l),
}
