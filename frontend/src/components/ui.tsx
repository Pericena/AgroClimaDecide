import { useEffect, useState, type ReactNode } from 'react'
import { getWeather } from '../data/climate'
import type { DailyWx, Level, Weather } from '../types'
import { Icon } from './Icons'

export function useWeather(lat?: number, lon?: number) {
  const [data, setData] = useState<Weather | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    if (lat === undefined || lon === undefined) return
    let alive = true
    setLoading(true)
    setError(null)
    getWeather(lat, lon)
      .then((w) => alive && setData(w))
      .catch(() => alive && setError('No se pudo obtener el clima. Revisa tu conexión.'))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [lat, lon])
  return { data, error, loading }
}

export const Dot = ({ level }: { level: Level }) => <span className={`dot dot-${level}`} />

export const Chip = ({ level, children }: { level: Level; children: ReactNode }) => (
  <span className={`chip chip-${level}`}>
    <Dot level={level} />
    {children}
  </span>
)

export const Spinner = ({ label }: { label?: string }) => (
  <div className="spinner-wrap">
    <div className="spinner" />
    {label && <p>{label}</p>}
  </div>
)

export const TopBar = ({ title, onBack, right }: { title: string; onBack?: () => void; right?: ReactNode }) => (
  <div className="topbar">
    {onBack ? (
      <button className="round-btn" onClick={onBack} aria-label="Volver">
        <Icon name="back" />
      </button>
    ) : (
      <span style={{ width: 40 }} />
    )}
    <h2>{title}</h2>
    <span style={{ minWidth: 40, display: 'flex', justifyContent: 'flex-end' }}>{right}</span>
  </div>
)

const fmtDay = (iso: string) => {
  const d = new Date(iso + 'T12:00:00')
  return ['D', 'L', 'M', 'M', 'J', 'V', 'S'][d.getDay()]
}

/** Lluvia (barras) y temperatura máxima (línea) por día. */
export function RainChart({ days, todayIdx, height = 150, showDates = true }: { days: DailyWx[]; todayIdx?: number; height?: number; showDates?: boolean }) {
  const w = 320
  const padB = 22
  const padT = 14
  const maxRain = Math.max(20, ...days.map((d) => d.rain))
  const bw = w / days.length
  const ch = height - padB - padT
  const temps = days.map((d) => d.tmax)
  const tmin = Math.min(...temps) - 2
  const tmax = Math.max(...temps) + 2
  const pts = days.map((d, i) => `${(i * bw + bw / 2).toFixed(1)},${(padT + ch - ((d.tmax - tmin) / (tmax - tmin)) * ch).toFixed(1)}`)
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="chart" role="img" aria-label="Lluvia y temperatura máxima diarias">
      {[0.25, 0.5, 0.75].map((g) => (
        <line key={g} x1="0" x2={w} y1={padT + ch * g} y2={padT + ch * g} stroke="#e4eae5" strokeWidth="1" />
      ))}
      {days.map((d, i) => {
        const h = (d.rain / maxRain) * ch
        return (
          <g key={d.date}>
            {todayIdx === i && <rect x={i * bw} y={0} width={bw} height={height - padB + 4} fill="#0f6b3f" opacity=".07" rx="4" />}
            <rect x={i * bw + bw * 0.2} y={padT + ch - h} width={bw * 0.6} height={Math.max(h, d.rain > 0 ? 1.5 : 0)} rx="3" fill={d.forecast ? '#9ac9ff' : '#3f8fe0'} />
            {showDates && (
              <text x={i * bw + bw / 2} y={height - 6} textAnchor="middle" fontSize="9.5" fill={todayIdx === i ? '#0f6b3f' : '#7a8a80'} fontWeight={todayIdx === i ? 800 : 500}>
                {todayIdx === i ? 'Hoy' : fmtDay(d.date)}
              </text>
            )}
          </g>
        )
      })}
      <polyline points={pts.join(' ')} fill="none" stroke="#f0883e" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={p.split(',')[0]} cy={p.split(',')[1]} r="2.2" fill="#f0883e" />
      ))}
    </svg>
  )
}

export const ChartLegend = () => (
  <div className="legend">
    <span>
      <i style={{ background: '#3f8fe0' }} /> Lluvia observada
    </span>
    <span>
      <i style={{ background: '#9ac9ff' }} /> Lluvia prevista
    </span>
    <span>
      <i style={{ background: '#f0883e', height: 3 }} /> Temp. máx.
    </span>
  </div>
)
