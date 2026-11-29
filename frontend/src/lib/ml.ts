import type { DailyWx } from '../types'

/**
 * Modelo de aprendizaje automático que corre EN EL NAVEGADOR con TensorFlow.js.
 *
 * Qué predice: cuánto cambiará el agua en las raíces (NASA GWETROOT, en puntos porcentuales) en 1, 2 y 3 días,
 * a partir de los últimos 7 días de lluvia, temperatura máxima y humedad, más la época del año.
 *
 * Cómo se evalúa (honesto): se entrena con el 80 % más antiguo de la serie y se prueba con el 20 % más reciente,
 * y se compara contra dos líneas base sin IA: "persistencia" (mañana igual que hoy) y "promedio del día del año".
 * Si el modelo no las supera en este lote, la pantalla lo dice.
 */
const W = 7
const H = 3

export interface MlResult {
  n: { train: number; test: number }
  epochs: number
  mae: { model: number[]; persistence: number[]; climatology: number[] }
  improvementVsPersistence: number // % de mejora en el error medio (positivo = mejor que persistencia)
  beatsBaseline: boolean
  forecast: { day: number; soil: number }[] // humedad prevista (%) para +1, +2, +3 días
  test: { date: string; real: number; pred: number }[] // horizonte de 3 días, sobre el periodo de prueba
  lastSoil: number
  backend: string
  seconds: number
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))

function features(w: DailyWx[]): number[] {
  const out: number[] = []
  w.forEach((d) => {
    out.push(clamp(d.rain, 0, 60) / 60, (d.tmax - 20) / 20, (d.soil ?? 0.5))
  })
  const last = new Date(w[w.length - 1].date + 'T12:00:00')
  const doy = (Number(last) - Number(new Date(last.getFullYear(), 0, 0))) / 86400000
  out.push(Math.sin((2 * Math.PI * doy) / 365), Math.cos((2 * Math.PI * doy) / 365))
  return out
}

export async function trainSoilModel(days: DailyWx[], onProgress?: (epoch: number, total: number, loss: number) => void): Promise<MlResult> {
  const t0 = performance.now()
  const clean = days.filter((d) => d.soil !== null)
  if (clean.length < 200) throw new Error('Hay pocos datos para entrenar (se necesitan al menos 200 días con humedad de raíces).')

  // Muestras: ventana de 7 días -> cambio de humedad a +1, +2 y +3 días
  const X: number[][] = []
  const Y: number[][] = []
  const meta: { date: string; base: number; doy: number }[] = []
  for (let i = W - 1; i < clean.length - H; i++) {
    const w = clean.slice(i - W + 1, i + 1)
    const base = clean[i].soil! * 100
    X.push(features(w))
    Y.push([1, 2, 3].map((h) => clean[i + h].soil! * 100 - base))
    const d = new Date(clean[i].date + 'T12:00:00')
    meta.push({ date: clean[i + H].date, base, doy: Math.floor((Number(d) - Number(new Date(d.getFullYear(), 0, 0))) / 86400000) })
  }
  const cut = Math.floor(X.length * 0.8)
  const tf = await import('@tensorflow/tfjs')
  // Red muy pequeña: la CPU basta, arranca al instante y evita problemas de WebGL en celulares modestos
  await tf.setBackend('cpu')
  await tf.ready()

  const ys = 10 // escala de la salida (puntos porcentuales)
  const xTrain = tf.tensor2d(X.slice(0, cut))
  const yTrain = tf.tensor2d(Y.slice(0, cut).map((r) => r.map((v) => v / ys)))
  const model = tf.sequential()
  model.add(tf.layers.dense({ inputShape: [X[0].length], units: 24, activation: 'relu', kernelRegularizer: tf.regularizers.l2({ l2: 0.001 }) }))
  model.add(tf.layers.dense({ units: 12, activation: 'relu' }))
  model.add(tf.layers.dense({ units: H }))
  model.compile({ optimizer: tf.train.adam(0.01), loss: 'meanSquaredError' })

  const epochs = 60
  await model.fit(xTrain, yTrain, {
    epochs,
    batchSize: 64,
    shuffle: true,
    verbose: 0,
    yieldEvery: 'never', // el valor por defecto depende de requestAnimationFrame y se pausa con la pestaña en segundo plano
    callbacks: { onEpochEnd: async (e, logs) => { onProgress?.(e + 1, epochs, logs?.loss ?? 0); await new Promise((r) => setTimeout(r, 0)) } },
  })

  // Evaluación en el 20 % más reciente
  const xTest = tf.tensor2d(X.slice(cut))
  const pred = (model.predict(xTest) as import('@tensorflow/tfjs').Tensor).arraySync() as number[][]
  xTest.dispose()

  // Línea base 2: promedio histórico del cambio por día del año (solo con el periodo de entrenamiento)
  const byDoy = new Map<number, number[][]>()
  meta.slice(0, cut).forEach((m, i) => {
    const k = Math.floor(m.doy / 15)
    byDoy.set(k, [...(byDoy.get(k) ?? []), Y[i]])
  })
  const clim = (doy: number): number[] => {
    const rows = byDoy.get(Math.floor(doy / 15))
    return rows ? [0, 1, 2].map((h) => rows.reduce((s, r) => s + r[h], 0) / rows.length) : [0, 0, 0]
  }

  const mae = { model: [0, 0, 0], persistence: [0, 0, 0], climatology: [0, 0, 0] }
  const testRows = Y.slice(cut)
  testRows.forEach((y, i) => {
    const c = clim(meta[cut + i].doy)
    for (let h = 0; h < H; h++) {
      mae.model[h] += Math.abs(pred[i][h] * ys - y[h])
      mae.persistence[h] += Math.abs(y[h])
      mae.climatology[h] += Math.abs(c[h] - y[h])
    }
  })
  const nT = testRows.length
  ;(Object.keys(mae) as (keyof typeof mae)[]).forEach((k) => (mae[k] = mae[k].map((v) => +(v / nT).toFixed(2))))

  const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
  const improvement = ((avg(mae.persistence) - avg(mae.model)) / avg(mae.persistence)) * 100

  // Pronóstico a partir de los últimos 7 días
  const last = clean.slice(-W)
  const lastSoil = last[last.length - 1].soil! * 100
  const xNow = tf.tensor2d([features(last)])
  const fc = (model.predict(xNow) as import('@tensorflow/tfjs').Tensor).arraySync() as number[][]
  xNow.dispose()
  xTrain.dispose()
  yTrain.dispose()
  const backend = tf.getBackend()
  model.dispose()

  return {
    n: { train: cut, test: nT },
    epochs,
    mae,
    improvementVsPersistence: +improvement.toFixed(1),
    beatsBaseline: improvement > 0 && avg(mae.model) < avg(mae.climatology),
    forecast: [1, 2, 3].map((d, h) => ({ day: d, soil: clamp(lastSoil + fc[0][h] * ys, 0, 100) })),
    test: Y.slice(cut).map((y, i) => ({ date: meta[cut + i].date, real: meta[cut + i].base + y[H - 1], pred: meta[cut + i].base + pred[i][H - 1] * ys })),
    lastSoil,
    backend,
    seconds: +((performance.now() - t0) / 1000).toFixed(1),
  }
}
