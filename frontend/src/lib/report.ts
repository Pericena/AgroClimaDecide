import type { Evaluation, DailyWx } from '../types'
import { levelName } from '../data/rules'
import { rotationFor, satCards } from '../data/rotation'
import type { MuniProps } from '../data/municipios'

export interface ReportInput {
  place: string
  municipio: string
  sowingDate?: string
  areaHa?: number
  client?: string
  user: string
  ev: Evaluation
  days: DailyWx[]
  todayIdx: number
  muni?: MuniProps
  aiText?: string
}

const GREEN: [number, number, number] = [15, 107, 63]
const COL: Record<string, [number, number, number]> = { green: [47, 166, 106], yellow: [245, 182, 61], red: [229, 72, 77], na: [169, 182, 174] }

/** Genera el informe PDF de una parcela (en el dispositivo; no se envía a ningún servidor). */
export async function buildReport(r: ReportInput): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const W = 210
  const M = 15
  let y = 0

  const ensure = (h: number) => {
    if (y + h > 280) {
      doc.addPage()
      y = 18
    }
  }
  const text = (t: string, size = 10, bold = false, color: [number, number, number] = [30, 40, 35], gap = 5) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    doc.setTextColor(...color)
    const lines = doc.splitTextToSize(t, W - 2 * M) as string[]
    lines.forEach((l) => {
      ensure(gap)
      doc.text(l, M, y)
      y += gap
    })
  }
  const h2 = (t: string) => {
    y += 3
    ensure(10)
    doc.setFillColor(...GREEN)
    doc.rect(M, y - 4, 1.6, 6, 'F')
    text(t, 12, true, GREEN, 6)
  }

  // Cabecera
  doc.setFillColor(...GREEN)
  doc.rect(0, 0, W, 30, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text('AgroClima', M, 14)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text('Informe de decisión agroclimática · Santa Cruz, Bolivia', M, 21)
  doc.text(new Date().toLocaleDateString('es-BO', { day: 'numeric', month: 'long', year: 'numeric' }), W - M, 21, { align: 'right' })
  y = 40

  text(r.place, 16, true, [20, 35, 27], 7)
  text(`${r.municipio} · ${r.areaHa ? r.areaHa + ' ha · ' : ''}${r.sowingDate ? 'siembra ' + r.sowingDate : 'sin fecha de siembra'}${r.client ? ' · ' + r.client : ''}`, 10, false, [107, 123, 114], 5)
  text(`Preparado para: ${r.user}`, 9, false, [107, 123, 114], 5)

  // Semáforo
  y += 3
  ensure(22)
  doc.setFillColor(...COL[r.ev.overall])
  doc.roundedRect(M, y, W - 2 * M, 16, 3, 3, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text(`Semáforo: ${levelName[r.ev.overall]}`, M + 5, y + 6.5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  const head = doc.splitTextToSize(r.ev.headline, W - 2 * M - 10) as string[]
  doc.text(head.slice(0, 2), M + 5, y + 11.5)
  y += 22

  // Etapa
  h2('Etapa del cultivo')
  text(r.ev.stage ? `${r.ev.stage.name}${r.ev.das !== undefined ? ` · día ${r.ev.das} desde la siembra` : ''}${r.ev.daysToHarvest ? ` · faltan ${r.ev.daysToHarvest} días a la cosecha` : ''}` : 'Sin cultivo sembrado.', 10)

  // Decisiones
  h2('Qué decidir hoy')
  r.ev.decisions.forEach((d) => {
    ensure(20)
    doc.setFillColor(...COL[d.level])
    doc.circle(M + 2, y - 1.2, 1.8, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(30, 40, 35)
    doc.text(`${d.label}: ${d.headline}`, M + 7, y)
    y += 5
    d.why.forEach((w) => {
      const lines = doc.splitTextToSize('· ' + w, W - 2 * M - 10) as string[]
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.5)
      doc.setTextColor(95, 112, 103)
      lines.forEach((l) => {
        ensure(4)
        doc.text(l, M + 7, y)
        y += 4
      })
    })
    y += 2
  })

  // Gráfico de lluvia
  h2('Lluvia y temperatura (7 días pasados y 7 previstos)')
  const slice = r.days.slice(Math.max(0, r.todayIdx - 6), r.todayIdx + 8)
  const maxR = Math.max(20, ...slice.map((d) => d.rain))
  const gh = 28
  ensure(gh + 12)
  const bw = (W - 2 * M) / slice.length
  slice.forEach((d, i) => {
    const h = (d.rain / maxR) * gh
    doc.setFillColor(d.forecast ? 154 : 63, d.forecast ? 201 : 143, d.forecast ? 255 : 224)
    doc.rect(M + i * bw + bw * 0.2, y + gh - h, bw * 0.6, Math.max(h, 0.3), 'F')
    doc.setFontSize(6.5)
    doc.setTextColor(120, 135, 126)
    doc.text(`${Math.round(d.tmax)}°`, M + i * bw + bw / 2, y + gh + 4, { align: 'center' })
    doc.text(d.date.slice(8), M + i * bw + bw / 2, y + gh + 7.5, { align: 'center' })
  })
  y += gh + 12
  text('Barras: lluvia diaria en mm (azul oscuro observada, claro prevista). Números: temperatura máxima y día del mes.', 7.5, false, [120, 135, 126], 4)

  // Lecturas NASA
  if (r.muni) {
    h2('Qué ven los satélites de la NASA en esta ubicación')
    satCards(r.muni, r.days[r.todayIdx]?.tmax ?? null, r.ev.metrics.soil !== null ? r.ev.metrics.soil * 100 : null).forEach((c) => {
      ensure(14)
      doc.setFillColor(...COL[c.level])
      doc.circle(M + 2, y - 1.2, 1.8, 'F')
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(30, 40, 35)
      doc.text(`${c.title}: ${c.value}`, M + 7, y)
      y += 4.5
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.5)
      doc.setTextColor(95, 112, 103)
      ;(doc.splitTextToSize(`${c.text} Fuente: ${c.source}.`, W - 2 * M - 10) as string[]).forEach((l) => {
        ensure(4)
        doc.text(l, M + 7, y)
        y += 4
      })
      y += 2
    })

    h2('Qué debe hacer el agricultor: secuencia de siembras')
    rotationFor(r.muni).forEach((s) => {
      text(`${s.when}: ${s.title}`, 10, true, [30, 40, 35], 5)
      text(`Cultivos: ${s.crops.join(' o ')}. ${s.text}`, 9, false, [95, 112, 103], 4.3)
      y += 1.5
    })
  }

  // IA
  if (r.aiText) {
    h2('Explicación con IA (Gemini)')
    text(r.aiText.replace(/\*\*/g, '').replace(/^\s*[*•]\s+/gm, '· '), 9.5, false, [30, 40, 35], 4.8)
    text('Generada por un modelo de IA a partir de los datos de este informe. Verifícala con tu técnico.', 8, false, [120, 135, 126], 4)
  }

  // Pie
  h2('Fuentes y límites')
  text(
    'Lluvia, temperatura y humedad del suelo observadas: NASA POWER. Pronóstico: Open-Meteo. Quemas: NASA FIRMS y MapBiomas. ' +
      'El clima es un promedio de una zona amplia y la salud de la tierra es una estimación a partir de las quemas, no un análisis de laboratorio. ' +
      'Los umbrales son orientativos. AgroClima es un apoyo a la decisión: no reemplaza al técnico agrícola.',
    8.5,
    false,
    [95, 112, 103],
    4.3,
  )

  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFontSize(7.5)
    doc.setTextColor(150, 160, 153)
    doc.text(`AgroClima · Informe generado en tu dispositivo · Página ${i} de ${pages}`, W / 2, 291, { align: 'center' })
  }
  doc.save(`AgroClima-${r.place.replace(/[^\w]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.pdf`)
}
