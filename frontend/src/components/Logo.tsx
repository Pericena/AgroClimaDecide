/** Marca de AgroClima: hoja y gota sobre un cuadrado verde. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c8f169" />
          <stop offset="1" stopColor="#2fa66a" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="15" fill="url(#lg)" />
      <path d="M14 33c0-10 6-16 19-16 0 11-6 17-16 17" fill="#0b4a2c" />
      <path d="M14 34c4-6 8-10 13-13" stroke="#c8f169" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M33 10s4 4 4 7a4 4 0 0 1-8 0c0-3 4-7 4-7z" fill="#fff" />
    </svg>
  )
}
