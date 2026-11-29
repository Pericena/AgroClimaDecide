import type { WxKind } from '../data/climate'

const P: Record<string, string> = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  flask: 'M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3M7.5 15h9',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',
  plus: 'M12 5v14M5 12h14',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  leaf: 'M5 19c0-9 5-14 15-14 0 10-5 15-14 15M5 19c3-5 6-8 10-10',
  thermo: 'M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0zM12 9v7',
  wind: 'M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h8',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 4l9 16H3zM12 10v4.5M12 17.5v.01',
  back: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  seed: 'M12 21v-9M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-3.5 2.5-5.5 6-5.5 0 3.5-2.5 5.5-6 5.5z',
  spray: 'M8 9h8v12H8zM10 9V6h4v3M14 4h4M16 2v4',
  wheat: 'M12 22V8M12 8c-2-1-3-3-3-5 2 1 3 3 3 5zM12 8c2-1 3-3 3-5-2 1-3 3-3 5zM12 14c-2-1-3-3-3-5M12 14c2-1 3-3 3-5M12 20c-2-1-3-3-3-5M12 20c2-1 3-3 3-5',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  pin: 'M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  logout: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
  fire: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z',
  chart: 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3',
  sprout: 'M12 21v-8M12 13c0-4-2.500-6-7-6 0 4 2.500 6 7 6zM12 15c0-3 2-5 6-5 0 3-2 5-6 5z',
  tractor: 'M3 16h3M3 13V9h7l2 4h4v3M16 13V8h3l2 5v3M7 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5',
  cloud: 'M7 18a4 4 0 0 1-.5-8 5.500 5.500 0 0 1 10.600 1.200A3.400 3.400 0 0 1 17 18z',
  rain: 'M7 14a4 4 0 0 1-.5-8 5.500 5.500 0 0 1 10.600 1.200A3.400 3.400 0 0 1 17 14zM8 17l-1 3M12 17l-1 3M16 17l-1 3',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.500l9 5 9-5',
  users: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2 20c0-3.500 3-5.500 7-5.500s7 2 7 5.500M17 11a3 3 0 1 0 0-6M18 14.500c2.500.5 4 2.200 4 5',
  shield: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2.200 2.200L15.500 10',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12v.01',
  satellite: 'M4 20l4-4M9 11l4 4M7 13l-3-3 4-4 3 3M14 10l3-3 4 4-3 3M12 12l3-3M5 5l2 2M17 17l2 2',
  field: 'M3 19l4-12h10l4 12zM6 15h12M8 11h8M12 7v12',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8v.01',
  copy: 'M9 9h11v11H9zM5 15V4h11',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  spark: 'M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800zM19 16l.8 2.200L22 19l-2.200.8L19 22l-.8-2.200L16 19l2.200-.8z',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
}

export function Icon({ name, size = 22, stroke = 1.8, color = 'currentColor' }: { name: keyof typeof P | string; size?: number; stroke?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={P[name] ?? ''} />
    </svg>
  )
}

export function GoogleG({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3A12 12 0 1 1 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7A20 20 0 1 0 44 24c0-1.300-.1-2.600-.4-3.900z" />
      <path fill="#FF3D00" d="M6.300 14.700l6.600 4.800A12 12 0 0 1 24 12c3 0 5.800 1.100 7.900 3l5.700-5.700A20 20 0 0 0 6.300 14.700z" />
      <path fill="#4CAF50" d="M24 44c5.200 0 9.900-2 13.400-5.200l-6.200-5.200A12 12 0 0 1 12.700 28l-6.500 5A20 20 0 0 0 24 44z" />
      <path fill="#1976D2" d="M43.600 20.100H42V20H24v8h11.300a12 12 0 0 1-4.100 5.600l6.200 5.200C37 39.200 44 34 44 24c0-1.300-.1-2.600-.4-3.900z" />
    </svg>
  )
}

export function WxIcon({ kind, size = 30, dark = false }: { kind: WxKind; size?: number; dark?: boolean }) {
  const cloud = <path d="M7 18a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.600 1.200A3.400 3.400 0 0 1 17 18z" fill={dark ? '#9fb0a6' : '#fff'} fillOpacity={dark ? 1 : 0.92} />
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {kind === 'sun' && (
        <g stroke="#ffd84d" strokeWidth="1.8" strokeLinecap="round" fill="#ffd84d">
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.400 1.400M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400" fill="none" />
        </g>
      )}
      {kind === 'partly' && (
        <>
          <circle cx="9" cy="9" r="3.600" fill="#ffd84d" />
          <path d="M9 2.500v1.200M2.500 9h1.200M4.400 4.400l.9.9M13.600 4.400l-.9.9" stroke="#ffd84d" strokeWidth="1.5" strokeLinecap="round" />
          <g transform="translate(2 3)">{cloud}</g>
        </>
      )}
      {kind === 'cloud' && <g transform="translate(0 1)">{cloud}</g>}
      {(kind === 'rain' || kind === 'storm') && (
        <>
          <g transform="translate(0 -2)">{cloud}</g>
          {kind === 'rain' ? (
            <path d="M8 18.500l-1 2.500M12 18.500l-1 2.500M16 18.500l-1 2.500" stroke="#8fd3ff" strokeWidth="1.800" strokeLinecap="round" />
          ) : (
            <path d="M12.500 15l-2.500 4h3l-1.500 3.500" stroke="#ffd84d" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          )}
        </>
      )}
    </svg>
  )
}

/** Ilustración de campo para pantallas de bienvenida (sin fotos externas). */
export function FieldArt() {
  const rows = Array.from({ length: 9 }, (_, i) => i)
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="field-art" aria-hidden>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd9a0" />
          <stop offset=".55" stopColor="#ffb870" />
          <stop offset="1" stopColor="#e9e6a0" />
        </linearGradient>
        <linearGradient id="soil" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4ea35b" />
          <stop offset="1" stopColor="#146a38" />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill="url(#sky)" />
      <circle cx="285" cy="118" r="46" fill="#fff6c9" opacity=".9" />
      <circle cx="285" cy="118" r="30" fill="#fff" opacity=".8" />
      <path d="M0 128c60-18 120-8 190-14s150 4 210-6v70H0z" fill="#7bb26b" opacity=".55" />
      <path d="M0 150h400v150H0z" fill="url(#soil)" />
      {rows.map((i) => {
        const y = 150 + i * i * 2.2 + i * 6
        const w = 4 + i * 2.2
        return (
          <path key={i} d={`M-20 ${y + 10 + i * 2} Q200 ${y - 6 - i} 420 ${y + 10 + i * 2}`} stroke="#c9f08a" strokeOpacity={0.18 + i * 0.06} strokeWidth={w} fill="none" />
        )
      })}
      <g transform="translate(78 168)">
        <path d="M0 80V20" stroke="#2f7d3e" strokeWidth="5" strokeLinecap="round" />
        <path d="M0 40C-28 38-40 18-38 0c24 2 38 18 38 40z" fill="#58b85f" />
        <path d="M0 28C26 26 38 8 36-8 12-6 0 8 0 28z" fill="#7bd36e" />
        <path d="M0 62C-22 60-32 44-30 28c20 2 30 14 30 34z" fill="#3f9c4d" />
      </g>
    </svg>
  )
}
