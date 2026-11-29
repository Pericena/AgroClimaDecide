import type { Evaluation } from '../types'
import type { MuniProps } from './municipios'

/**
 * Cliente del servidor de IA (backend FastAPI + Gemini).
 * La clave de Gemini vive solo en el servidor; el navegador nunca la ve.
 * En desarrollo usa http://127.0.0.1:8000; en producción hay que definir VITE_API_URL.
 */
export const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? (import.meta.env.DEV ? 'http://127.0.0.1:8000' : '')

export type Nivel = 'simple' | 'tecnico' | 'ejecutivo'

export interface IaAnswer {
  respuesta: string
  herramientas: string[]
  no_verificados: string[]
  modelo: string
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_URL) throw new Error('sin-servidor')
  const r = await fetch(API_URL + path, { ...init, headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(60000) })
  if (!r.ok) {
    const j = await r.json().catch(() => ({}))
    throw new Error(j.detail ?? `Error ${r.status}`)
  }
  return r.json()
}

export async function iaDisponible(): Promise<boolean> {
  try {
    const e = await call<{ activa: boolean }>('/api/ia/estado')
    return e.activa
  } catch {
    return false
  }
}

export const iaChat = (body: { mensaje: string; historial: { rol: 'usuario' | 'asistente'; texto: string }[]; contexto: unknown; nivel: Nivel; rol: string }) =>
  call<IaAnswer>('/api/ia/chat', { method: 'POST', body: JSON.stringify(body) })

export const iaExplicar = (body: { contexto: unknown; nivel: Nivel; rol: string }) =>
  call<{ texto: string; no_verificados: string[]; modelo: string }>('/api/ia/explicar', { method: 'POST', body: JSON.stringify(body) })

// ---------- Telegram ----------
export const tgConfig = () => call<{ activo: boolean; bot: string | null }>('/api/telegram/config')
export const tgEstado = (codigo: string) => call<{ vinculado: boolean; usuario: string | null }>(`/api/telegram/estado?codigo=${encodeURIComponent(codigo)}`)
export const tgEnviar = (codigo: string, texto: string) => call<{ enviado: boolean }>('/api/telegram/enviar', { method: 'POST', body: JSON.stringify({ codigo, texto }) })

/** Resumen compacto que se entrega al modelo: son las cifras que el motor de reglas ya calculó. */
export function buildContext(place: { name: string; sub: string; sowingDate?: string }, ev: Evaluation, muni?: MuniProps) {
  return {
    lugar: place.name,
    municipio: muni?.municipio ?? place.sub,
    fecha_siembra: place.sowingDate ?? 'sin registrar',
    etapa: ev.stage?.name ?? 'sin sembrar',
    dias_desde_siembra: ev.das,
    semaforo: ev.overall,
    mensaje_principal: ev.headline,
    lluvia_7d_pasados_mm: Math.round(ev.metrics.rain7),
    lluvia_3d_prevista_mm: Math.round(ev.metrics.rainNext3),
    lluvia_7d_prevista_mm: Math.round(ev.metrics.rainNext7),
    agua_en_raices_pct: ev.metrics.soil !== null ? Math.round(ev.metrics.soil * 100) : null,
    calor_max_3d_c: Math.round(ev.metrics.tmaxNext3),
    dias_sin_lluvia: ev.metrics.dryDays,
    riesgos: ev.alerts.map((a) => ({ riesgo: a.label, nivel: a.level, detalle: a.text })),
    decisiones: ev.decisions.map((d) => ({ decision: d.label, nivel: d.level, titular: d.headline, motivos: d.why })),
    lecturas_nasa: muni
      ? { focos_2025: muni.focos, salud_tierra: muni.salud, calor_max_anual_c: muni.tmax, lluvia_anual_mm: Math.round(muni.precip), agua_raices_anual_pct: muni.humedad, nivel: muni.riesgo }
      : undefined,
  }
}
