import { useMemo, useRef, useState } from 'react'
import type { Point } from '../lib/stats'

export interface Series {
  name: string
  color: string
  points: Point[]
  type: 'bar' | 'line'
  dashed?: boolean
}

const W = 320
const PAD = { l: 30, r: 8, t: 12, b: 22 }

/** Gráfico interactivo: pasa el dedo o el mouse para ver el valor de cada punto. */
export function InteractiveChart({ series, unit, threshold, height = 190 }: { series: Series[]; unit: string; threshold?: { value: number; label: string }; height?: number }) {
  const [hover, setHover] = useState<number | null>(null)
  const ref = useRef<SVGSVGElement>(null)
  const n = Math.max(...series.map((s) => s.points.length), 1)
  const h = height - PAD.t - PAD.b
  const w = W - PAD.l - PAD.r

  const [min, max] = useMemo(() => {
    const vals = series.flatMap((s) => s.points.map((p) => p.value)).filter((v): v is number => v !== null)
    if (threshold) vals.push(threshold.value)
    if (!vals.length) return [0, 1]
    let lo = Math.min(...vals)
    let hi = Math.max(...vals)
    if (series.some((s) => s.type === 'bar')) lo = Math.min(0, lo)
    if (hi === lo) hi = lo + 1
    const pad = (hi - lo) * 0.08
    return [series.some((s) => s.type === 'bar') ? lo : lo - pad, hi + pad]
  }, [series, threshold])

  const x = (i: number) => PAD.l + (n <= 1 ? w / 2 : (i / (n - 1)) * w)
  const bw = Math.max(1.2, (w / n) * 0.7)
  const y = (v: number) => PAD.t + h - ((v - min) / (max - min)) * h
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => min + (max - min) * t)

  const onMove = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    setHover(Math.max(0, Math.min(n - 1, Math.round(((px - PAD.l) / w) * (n - 1)))))
  }

  const labelIdx = [0, Math.floor(n / 2), n - 1]
  const first = series[0]
  const tipPoints = hover === null ? [] : series.map((s) => ({ s, p: s.points[hover] })).filter((t) => t.p && t.p.value !== null)
  const tx = hover === null ? 0 : x(hover)

  return (
    <div className="chart-wrap">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${height}`}
        className="chart"
        role="img"
        aria-label="Gráfico interactivo"
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        style={{ touchAction: 'pan-y' }}
      >
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="#e4eae5" strokeWidth="1" />
            <text x={PAD.l - 4} y={y(t) + 3} textAnchor="end" fontSize="8.5" fill="#7a8a80">
              {Math.abs(t) >= 100 ? Math.round(t) : t.toFixed(t % 1 === 0 ? 0 : 1)}
            </text>
          </g>
        ))}
        {threshold && (
          <g>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(threshold.value)} y2={y(threshold.value)} stroke="#e5484d" strokeWidth="1.2" strokeDasharray="4 3" />
            <text x={W - PAD.r} y={y(threshold.value) - 3} textAnchor="end" fontSize="8.5" fill="#e5484d" fontWeight="700">
              {threshold.label}
            </text>
          </g>
        )}
        {series.map((s) =>
          s.type === 'bar' ? (
            <g key={s.name}>
              {s.points.map((p, i) =>
                p.value === null ? null : (
                  <rect key={i} x={x(i) - bw / 2} y={Math.min(y(p.value), y(0))} width={bw} height={Math.abs(y(0) - y(p.value))} rx={bw > 4 ? 2 : 0} fill={s.color} opacity={hover === i ? 1 : 0.8} />
                ),
              )}
            </g>
          ) : (
            <polyline
              key={s.name}
              fill="none"
              stroke={s.color}
              strokeWidth={s.dashed ? 1.6 : 2.2}
              strokeDasharray={s.dashed ? '4 3' : undefined}
              strokeLinejoin="round"
              strokeLinecap="round"
              points={s.points.map((p, i) => (p.value === null ? null : `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`)).filter(Boolean).join(' ')}
            />
          ),
        )}
        {labelIdx.map((i) => (
          <text key={i} x={x(i)} y={height - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fontSize="8.5" fill="#7a8a80">
            {first?.points[i]?.label}
          </text>
        ))}
        {hover !== null && (
          <g>
            <line x1={tx} x2={tx} y1={PAD.t} y2={PAD.t + h} stroke="#0b4a2c" strokeWidth="1" opacity=".5" />
            {tipPoints.map(({ s, p }) => (
              <circle key={s.name} cx={tx} cy={y(p.value!)} r="3.4" fill="#fff" stroke={s.color} strokeWidth="2" />
            ))}
          </g>
        )}
      </svg>
      {hover !== null && tipPoints.length > 0 && (
        <div className="chart-tip" style={{ left: `${Math.min(78, Math.max(2, (tx / W) * 100 - 12))}%` }}>
          <b>{first?.points[hover]?.label}</b>
          {tipPoints.map(({ s, p }) => (
            <span key={s.name}>
              <i style={{ background: s.color }} /> {s.name}: {p.value!.toFixed(1)} {unit}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
