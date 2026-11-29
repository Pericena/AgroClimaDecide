import type { Feature, FeatureCollection, Polygon } from 'geojson'

export interface MuniProps {
  lat: number
  lon: number
  municipio: string
  focos: number
  tmax: number
  precip: number
  humedad: number
  riesgo: string
  salud: number
  alerta: string
  rotacion: string
}
export type MuniFeature = Feature<Polygon, MuniProps>
export type MuniCollection = FeatureCollection<Polygon, MuniProps>

let cache: Promise<MuniCollection> | null = null
export function loadMunicipios(): Promise<MuniCollection> {
  cache ??= fetch(`${import.meta.env.BASE_URL}data/santacruz.geojson`).then((r) => r.json())
  return cache
}

// Zonas soyeras de referencia para la vista de acopio / agroindustria
export const SOY_ZONES = [
  'San Julián',
  'Cuatro Cañadas',
  'Pailón',
  'Yapacaní',
  'Warnes',
  'Okinawa Uno',
  'Cotoca',
  'San Pedro (Santistevan)',
  'Montero',
  'Portachuelo',
]

export const riskTone = (r: string) => (r.startsWith('CR') ? 'red' : r.startsWith('MOD') ? 'yellow' : 'green')
export const riskLabel = (r: string) => (r.startsWith('CR') ? 'Crítico' : r.startsWith('MOD') ? 'Moderado' : 'Estable')
