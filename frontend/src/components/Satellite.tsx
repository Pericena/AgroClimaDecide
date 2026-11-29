import { cropAdvice, rotationFor, satCards } from '../data/rotation'
import type { MuniProps } from '../data/municipios'
import { CropChip } from './Crops'
import { Icon } from './Icons'

/** Carrusel horizontal con "snap": se desliza con el dedo. */
export function Carousel({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <div className="carousel" role="list" aria-label={label}>
      {children}
    </div>
  )
}

export function SatelliteCards({ p, tmax, soilPct }: { p: MuniProps; tmax: number | null; soilPct: number | null }) {
  return (
    <Carousel label="Lecturas de los satélites">
      {satCards(p, tmax, soilPct).map((c) => (
        <article key={c.id} className={`sat sat-${c.level}`} role="listitem">
          <div className="sat-top">
            <span className="sat-ic">
              <Icon name={c.icon} size={18} />
            </span>
            <span className={`dot dot-${c.level}`} />
          </div>
          <h4>{c.title}</h4>
          <b className="sat-val">{c.value}</b>
          <p>{c.text}</p>
          <small>{c.source}</small>
        </article>
      ))}
    </Carousel>
  )
}

export function CropAdviceCard({ p, tmax, soilPct }: { p: MuniProps; tmax: number | null; soilPct: number | null }) {
  const a = cropAdvice(soilPct ?? p.humedad, tmax ?? p.tmax, p.precip)
  return (
    <section className={`advice advice-${a.level}`}>
      <span className="advice-ic">
        <Icon name="sprout" size={20} />
      </span>
      <div>
        <h4>{a.title}</h4>
        <p>{a.text}</p>
        <div className="crop-chips">
          {a.crops.map((c) => (
            <CropChip key={c} name={c} />
          ))}
        </div>
      </div>
    </section>
  )
}

/** Secuencia de siembras (1ra, 2da, 3ra) como línea de tiempo. */
export function RotationTimeline({ p }: { p: MuniProps }) {
  const steps = rotationFor(p)
  return (
    <ol className="timeline">
      {steps.map((s) => (
        <li key={s.n}>
          <span className="tl-dot">
            <Icon name={s.icon} size={16} />
          </span>
          <div className="tl-body">
            <small>{s.when}</small>
            <h4>{s.title}</h4>
            <div className="crop-chips">
              {s.crops.map((c) => (
                <CropChip key={c} name={c} />
              ))}
            </div>
            <p>{s.text}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
