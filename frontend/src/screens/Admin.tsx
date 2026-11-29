import { useCallback, useEffect, useMemo, useState } from 'react'
import { useApp } from '../AppContext'
import { Carousel } from '../components/Satellite'
import { Icon } from '../components/Icons'
import { Kpi } from '../components/Kpis'
import { Chip, Spinner } from '../components/ui'
import { addDays, fetchPower, getWeather, localISO } from '../data/climate'
import { evaluate, levelName } from '../data/rules'
import { store, type AllData } from '../data/store'
import type { Field, Level, Role } from '../types'

const ROLE_LABEL: Record<Role, string> = { productor: 'Productor', tecnico: 'Técnico', acopio: 'Acopio', admin: 'Administrador' }
const ROLE_ICON: Record<Role, string> = { productor: 'sprout', tecnico: 'chart', acopio: 'wheat', admin: 'shield' }

function Sec({ icon, title, note }: { icon: string; title: string; note?: string }) {
  return (
    <div className="sec">
      <span className="sec-ic">
        <Icon name={icon} size={15} />
      </span>
      <h3>{title}</h3>
      {note && <small>{note}</small>}
    </div>
  )
}

interface FieldRisk {
  field: Field
  level: Level
  text: string
}

export function Admin() {
  const { uid, profile } = useApp()
  const [data, setData] = useState<AllData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [risks, setRisks] = useState<FieldRisk[] | null>(null)
  const [checks, setChecks] = useState<{ name: string; ok: boolean; ms: number }[] | null>(null)
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    if (!uid) return
    store
      .listAll(uid)
      .then(setData)
      .catch(() => setError('No tienes permiso para ver los datos de todos los usuarios. Marca tu cuenta como administradora en Firebase (ver README).'))
  }, [uid])

  // Riesgo climático de las parcelas (una consulta por ubicación distinta, máximo 12)
  useEffect(() => {
    if (!data) return
    let alive = true
    const byLoc = new Map<string, Field[]>()
    data.fields.forEach((f) => {
      const k = `${f.lat.toFixed(2)},${f.lon.toFixed(2)}`
      byLoc.set(k, [...(byLoc.get(k) ?? []), f])
    })
    Promise.all(
      [...byLoc.values()].slice(0, 12).map((fs) =>
        getWeather(fs[0].lat, fs[0].lon)
          .then((w) => fs.map((f) => {
            const ev = evaluate(w.daily, w.todayIdx, f.sowingDate)
            return { field: f, level: ev.overall, text: ev.headline }
          }))
          .catch(() => [] as FieldRisk[]),
      ),
    ).then((r) => alive && setRisks(r.flat()))
    return () => {
      alive = false
    }
  }, [data])

  const stats = useMemo(() => {
    if (!data) return null
    const by = (r: Role) => data.profiles.filter((p) => p.role === r).length
    const ha = data.fields.reduce((s, f) => s + (f.areaHa ?? 0), 0)
    const muniCount = new Map<string, number>()
    data.fields.forEach((f) => muniCount.set(f.municipio, (muniCount.get(f.municipio) ?? 0) + 1))
    return { by, ha, munis: [...muniCount.entries()].sort((a, b) => b[1] - a[1]), nMunis: muniCount.size }
  }, [data])

  const nameOf = useCallback((u: string) => data?.profiles.find((p) => p.uid === u)?.name ?? 'Usuario', [data])

  const runChecks = async () => {
    setChecking(true)
    const t = async (name: string, fn: () => Promise<unknown>) => {
      const s = performance.now()
      try {
        await fn()
        return { name, ok: true, ms: Math.round(performance.now() - s) }
      } catch {
        return { name, ok: false, ms: Math.round(performance.now() - s) }
      }
    }
    const today = localISO(new Date())
    setChecks(
      await Promise.all([
        t('Open-Meteo (pronóstico)', async () => {
          const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=-16.79&longitude=-62.81&daily=precipitation_sum&forecast_days=1')
          if (!r.ok) throw new Error()
        }),
        t('NASA POWER (clima observado)', () => fetchPower(-16.79, -62.81, addDays(today, -10), addDays(today, -8))),
        t('Mapa base (Esri)', async () => {
          const r = await fetch('https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/5/10/11')
          if (!r.ok) throw new Error()
        }),
      ]),
    )
    setChecking(false)
  }

  const exportCsv = () => {
    if (!data) return
    const esc = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`
    const rows = [
      ['usuario', 'correo', 'rol', 'parcela', 'municipio', 'superficie_ha', 'fecha_siembra', 'cliente'],
      ...data.fields.map((f) => {
        const o = data.profiles.find((p) => p.uid === f.owner)
        return [o?.name, o?.email, o?.role, f.name, f.municipio, f.areaHa, f.sowingDate, f.client]
      }),
    ]
    const blob = new Blob(['﻿' + rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `agroclima-parcelas-${localISO(new Date())}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  if (error) return <div className="screen"><p className="notice">{error}</p></div>
  if (!data || !stats) return <div className="screen"><Spinner label="Cargando el panel…" /></div>

  const maxM = Math.max(1, ...stats.munis.map((m) => m[1]))
  const rc = { red: risks?.filter((r) => r.level === 'red').length ?? 0, yellow: risks?.filter((r) => r.level === 'yellow').length ?? 0, green: risks?.filter((r) => r.level === 'green').length ?? 0 }

  return (
    <div className="screen">
      <header className="home-head">
        <div>
          <span className="muted">Panel de administración</span>
          <h1>{(profile?.name ?? 'Administrador').split(' ')[0]}</h1>
        </div>
        <span className="chip chip-na admin-chip">
          <Icon name="shield" size={13} /> Administrador
        </span>
      </header>

      <Sec icon="grid" title="Resumen general" note="Desliza" />
      <div className="carousel kpi-car">
        <Kpi label="Usuarios" value={String(data.profiles.length)} sub="registrados" />
        <Kpi label="Productores" value={String(stats.by('productor'))} />
        <Kpi label="Técnicos" value={String(stats.by('tecnico'))} />
        <Kpi label="Acopio" value={String(stats.by('acopio'))} />
        <Kpi label="Parcelas" value={String(data.fields.length)} sub={`${stats.nMunis} municipios`} />
        <Kpi label="Superficie" value={`${stats.ha.toLocaleString('es-BO')} ha`} />
        <Kpi label="Registros" value={String(data.logs.length)} sub="de campaña" />
      </div>

      <Sec icon="cloud" title="Riesgo climático de las parcelas" />
      {!risks ? (
        <Spinner label="Consultando el clima de cada parcela…" />
      ) : (
        <>
          <div className="risk-split" aria-label="Distribución de riesgo">
            {(['red', 'yellow', 'green'] as const).map((l) => (
              <div key={l} className={`rs rs-${l}`}>
                <b>{rc[l]}</b>
                <small>{l === 'red' ? 'Riesgo alto' : l === 'yellow' ? 'Atención' : 'Favorable'}</small>
              </div>
            ))}
          </div>
          <Carousel label="Parcelas por riesgo">
            {risks
              .slice()
              .sort((a, b) => ['green', 'na', 'yellow', 'red'].indexOf(b.level) - ['green', 'na', 'yellow', 'red'].indexOf(a.level))
              .map((r) => (
                <article key={r.field.id} className={`sat sat-${r.level}`} role="listitem">
                  <div className="sat-top">
                    <span className="sat-ic">
                      <Icon name="field" size={17} />
                    </span>
                    <Chip level={r.level}>{levelName[r.level]}</Chip>
                  </div>
                  <h4>{r.field.name}</h4>
                  <small className="adm-sub">
                    {r.field.municipio} · {nameOf(r.field.owner ?? '')}
                  </small>
                  <p>{r.text}</p>
                </article>
              ))}
          </Carousel>
        </>
      )}

      <Sec icon="users" title="Usuarios y roles" note={`${data.profiles.length}`} />
      <div className="stack-sm">
        {data.profiles.length === 0 && <p className="muted small">Aún no hay usuarios registrados.</p>}
        {data.profiles
          .slice()
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((p) => (
            <div className="card user-row" key={p.uid}>
              <span className="ic-sq ic-na">
                <Icon name={ROLE_ICON[p.role]} size={17} />
              </span>
              <span className="grow">
                <b>{p.name}</b>
                <small>{p.email}</small>
                <small>
                  {ROLE_LABEL[p.role]} · {p.municipio} · alta {new Date(p.createdAt).toLocaleDateString('es-BO')}
                </small>
              </span>
              <span className="user-n">
                <b>{data.fields.filter((f) => f.owner === p.uid).length}</b>
                <small>parcelas</small>
              </span>
            </div>
          ))}
      </div>

      <Sec icon="map" title="Parcelas por municipio" />
      <div className="card bars">
        {stats.munis.length === 0 && <p className="muted small">Sin parcelas registradas.</p>}
        {stats.munis.slice(0, 8).map(([m, n]) => (
          <div key={m} className="bar-row">
            <span>{m}</span>
            <div className="bar">
              <i style={{ width: `${(n / maxM) * 100}%` }} />
            </div>
            <b>{n}</b>
          </div>
        ))}
      </div>

      <Sec icon="list" title="Actividad reciente" />
      <div className="stack-sm">
        {data.logs.length === 0 && <p className="muted small">Sin registros todavía.</p>}
        {data.logs
          .slice()
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, 6)
          .map((l) => (
            <div className="card log" key={l.id}>
              <span className="ic-sq ic-na">
                <Icon name={l.type === 'siembra' ? 'seed' : l.type === 'aplicacion' ? 'spray' : l.type === 'cosecha' ? 'wheat' : 'cal'} size={16} />
              </span>
              <div>
                <b>
                  {l.type[0].toUpperCase() + l.type.slice(1)} · {nameOf(l.uid)}
                </b>
                <small>{l.text}</small>
                <small className="muted">{l.date}</small>
              </div>
            </div>
          ))}
      </div>

      <Sec icon="satellite" title="Estado de las fuentes de datos" />
      <div className="card">
        {checks ? (
          <div className="stack-sm">
            {checks.map((c) => (
              <div className="alert-row" key={c.name}>
                <span className={`dot dot-${c.ok ? 'green' : 'red'}`} />
                <div>
                  <b>{c.name}</b>
                  <small>{c.ok ? `Responde en ${c.ms} ms` : 'No responde'}</small>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted small">Comprueba que NASA POWER, Open-Meteo y el mapa base respondan.</p>
        )}
        <div className="row2">
          <button className="btn btn-ghost btn-sm" disabled={checking} onClick={runChecks}>
            <Icon name="eye" size={15} /> {checking ? 'Comprobando…' : 'Comprobar ahora'}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={exportCsv}>
            <Icon name="copy" size={15} /> Descargar CSV
          </button>
        </div>
      </div>
      <p className="muted small center src">Los datos personales se usan solo para administrar el servicio. Acceso limitado a cuentas de administración.</p>
    </div>
  )
}
