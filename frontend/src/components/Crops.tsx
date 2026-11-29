/** Íconos de cultivos (trazo simple, mismo estilo que el resto de íconos). */
const CROPS: Record<string, string> = {
  soya: 'M5 18c-1.500-4.500 1-10 7-12.500 2.500 3.500 2 9-1.500 12.500-2 1.500-4.500 1-5.500 0zM9 13h.01M12 10h.01M10 16h.01',
  maiz: 'M12 3c3 2 4.500 7 3.500 12-.8 3-2 5-3.500 6-1.500-1-2.700-3-3.500-6C7.500 10 9 5 12 3zM10 8h4M9.500 11h5M10 14h4M12 3v18',
  trigo: 'M12 22V8M12 8c-2-1-3-3-3-5 2 1 3 3 3 5zM12 8c2-1 3-3 3-5-2 1-3 3-3 5zM12 14c-2-1-3-3-3-5M12 14c2-1 3-3 3-5M12 20c-2-1-3-3-3-5M12 20c2-1 3-3 3-5',
  girasol: 'M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2.500v2.500M12 15v2M5 10h2.500M16.500 10H19M7 5l1.800 1.800M15.200 13.200L17 15M17 5l-1.800 1.800M8.800 13.200L7 15M12 17v4.500M12 20c-2.500 0-4-1-4.500-2.500M12 20c2.500 0 4-1 4.500-2.500',
  sorgo: 'M12 3c3 0 4.500 3 4.500 6.500S15 16 12 16s-4.500-3-4.500-6.500S9 3 12 3zM12 16v5.500M8 8h8M7.800 11.500h8.400M9 14.500h6',
  cana: 'M8 21V7M12 21V3M16 21V6M5.500 11l2.500-2.500 2.500 2.500M9.500 9l2.500-2.500L14.500 9M13.500 12l2.500-2.500 2.500 2.500',
  arroz: 'M12 21V10M12 10c0-3.500 2-6 5.500-6 .5 3-1 5.500-3.500 6.500M12 13c-2-2-5-2.500-7.500-1M12 16.500c2-2 5-2.500 7.500-1M17.500 4c1.500 2 .5 4.500-1.500 6',
  sprout: 'M12 21v-8M12 13c0-4-2.500-6-7-6 0 4 2.500 6 7 6zM12 15c0-3 2-5 6-5 0 3-2 5-6 5z',
}

export const CROP_LIST: { id: keyof typeof CROPS; label: string; active: boolean }[] = [
  { id: 'soya', label: 'Soya', active: true },
  { id: 'maiz', label: 'Maíz', active: false },
  { id: 'trigo', label: 'Trigo', active: false },
  { id: 'girasol', label: 'Girasol', active: false },
  { id: 'sorgo', label: 'Sorgo', active: false },
  { id: 'cana', label: 'Caña', active: false },
  { id: 'arroz', label: 'Arroz', active: false },
]

/** Ícono según el nombre del cultivo, aunque venga con tildes o variantes (soya, soja, fréjol caupí...). */
export function cropKey(name: string): keyof typeof CROPS {
  const n = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  if (/soy|soj|frejol|caupi/.test(n)) return 'soya'
  if (/maiz/.test(n)) return 'maiz'
  if (/trigo|avena/.test(n)) return 'trigo'
  if (/girasol/.test(n)) return 'girasol'
  if (/sorgo|brachiaria|pasto/.test(n)) return 'sorgo'
  if (/cana/.test(n)) return 'cana'
  if (/arroz/.test(n)) return 'arroz'
  return 'sprout'
}

export function CropIcon({ name, size = 16, color = 'currentColor' }: { name: string; size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={CROPS[cropKey(name)]} />
    </svg>
  )
}

export function CropChip({ name }: { name: string }) {
  return (
    <span className="crop-chip">
      <CropIcon name={name} size={13} /> {name}
    </span>
  )
}
