import type { MuniFeature } from './municipios'

/** Punto dentro de un polígono (ray casting). El anillo viene como [lon, lat]. */
function inRing(lat: number, lon: number, ring: number[][]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Municipio que contiene la coordenada; si cae fuera (borde), el de centro más cercano. */
export function findMuni(lat: number, lon: number, features: MuniFeature[]): { feature: MuniFeature; inside: boolean } | null {
  for (const f of features) {
    if (f.geometry.coordinates.some((ring) => inRing(lat, lon, ring))) return { feature: f, inside: true }
  }
  let best: MuniFeature | null = null
  let d = Infinity
  for (const f of features) {
    const dd = (f.properties.lat - lat) ** 2 + (f.properties.lon - lon) ** 2
    if (dd < d) {
      d = dd
      best = f
    }
  }
  return best ? { feature: best, inside: false } : null
}
