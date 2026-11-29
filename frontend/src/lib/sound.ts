/** Sonidos de alerta generados con WebAudio (sin archivos). Rojo: urgente. Amarillo: aviso. */
let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    return ctx
  } catch {
    return null
  }
}

/** Los navegadores solo permiten sonido después de un toque del usuario: se "desbloquea" en el primero. */
export function unlockAudio() {
  const unlock = () => {
    const c = audio()
    if (c && c.state === 'suspended') void c.resume()
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
}

function tone(c: AudioContext, freq: number, start: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(0.0001, c.currentTime + start)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), c.currentTime + start + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur)
  o.connect(g).connect(c.destination)
  o.start(c.currentTime + start)
  o.stop(c.currentTime + start + dur + 0.05)
}

export type Urgency = 'red' | 'yellow' | 'info'

export function playAlert(urgency: Urgency, volume = 0.6): boolean {
  const c = audio()
  if (!c) return false
  if (c.state === 'suspended') void c.resume()
  const v = Math.max(0, Math.min(1, volume)) * 0.35
  if (urgency === 'red') {
    // tres pulsos alternados: llama la atención
    ;[880, 660, 880, 660, 880].forEach((f, i) => tone(c, f, i * 0.2, 0.17, v, 'square'))
  } else if (urgency === 'yellow') {
    ;[660, 880].forEach((f, i) => tone(c, f, i * 0.22, 0.2, v, 'triangle'))
  } else {
    tone(c, 740, 0, 0.25, v, 'sine')
  }
  return true
}

export function vibrate(urgency: Urgency) {
  if (!('vibrate' in navigator)) return
  navigator.vibrate(urgency === 'red' ? [250, 120, 250, 120, 400] : urgency === 'yellow' ? [200, 100, 200] : [120])
}
