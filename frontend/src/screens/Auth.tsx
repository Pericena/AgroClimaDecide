import { useState } from 'react'
import { DEMO_USERS, authMessage, useApp } from '../AppContext'
import { FieldArt, GoogleG, Icon } from '../components/Icons'
import { Logo } from '../components/Logo'
import { firebaseReady } from '../firebase'
import type { Role } from '../types'

export function Welcome() {
  const { login, register, google, say } = useApp()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      const m = authMessage(e)
      setError(m)
      say(m)
    } finally {
      setBusy(false)
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    void run(() => (mode === 'register' ? register(email.trim(), pass, name.trim()) : login(email.trim(), pass)))
  }

  const switchMode = (m: 'login' | 'register') => {
    setMode(m)
    setError(null)
  }

  return (
    <div className="auth">
      <header className="auth-hero">
        <FieldArt />
        <div className="auth-hero-shade" />
        <div className="brand">
          <Logo size={46} />
          <div>
            <strong>AgroClima</strong>
            <span>Santa Cruz · Bolivia</span>
          </div>
        </div>
        <h1>Decide cuándo sembrar, aplicar y cosechar</h1>
        <p>Clima satelital de la NASA convertido en alertas claras para tu campaña de soja.</p>
      </header>

      <main className="auth-sheet">
        <div className="auth-tabs" role="tablist">
          <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => switchMode('login')}>
            Iniciar sesión
          </button>
          <button role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'on' : ''} onClick={() => switchMode('register')}>
            Crear cuenta
          </button>
        </div>

        {mode === 'register' && !firebaseReady ? (
          <p className="notice">Las cuentas nuevas aún no están habilitadas en esta versión. Usa una de las cuentas de prueba de abajo para recorrer la app.</p>
        ) : (
        <form onSubmit={submit} className="stack">
          {mode === 'register' && (
            <label className="field">
              <span>Nombre completo</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" autoComplete="name" required />
            </label>
          )}
          <label className="field">
            <span>Correo electrónico</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@ejemplo.com" autoComplete="email" required />
          </label>
          <label className="field">
            <span>Contraseña</span>
            <div className="pass">
              <input
                type={show ? 'text' : 'password'}
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                minLength={6}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                required
              />
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                {show ? 'Ocultar' : 'Ver'}
              </button>
            </div>
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Un momento…' : mode === 'register' ? 'Crear cuenta' : 'Entrar'}
          </button>
        </form>
        )}

        {firebaseReady && (
          <>
            <div className="or">o</div>
            <button className="btn btn-ghost" disabled={busy} onClick={() => run(google)}>
              <GoogleG size={20} /> Continuar con Google
            </button>
          </>
        )}

        <section className="demo-accounts">
          <h3>Cuentas de prueba</h3>
          <p className="muted small">
            Toca una cuenta para completar el formulario. Contraseña: <b>Agro2026!</b>
          </p>
          {DEMO_USERS.map((u) => (
            <button
              key={u.email}
              type="button"
              className="demo-user"
              onClick={() => {
                setMode('login')
                setEmail(u.email)
                setPass(u.pass)
                setError(null)
              }}
            >
              <span className="role-ic">
                <Icon name={u.role === 'productor' ? 'sprout' : u.role === 'tecnico' ? 'chart' : u.role === 'acopio' ? 'wheat' : 'shield'} size={20} />
              </span>
              <span className="grow">
                <b>{u.title}</b>
                <small>{u.email}</small>
              </span>
              <Icon name="right" size={18} />
            </button>
          ))}
        </section>
        {!firebaseReady && import.meta.env.DEV && <p className="notice">Firebase no está configurado: solo funcionan las cuentas de prueba.</p>}
      </main>
    </div>
  )
}

const ROLES: { id: Role; title: string; text: string; icon: string }[] = [
  { id: 'productor', title: 'Productor', text: 'Decido cuándo sembrar, aplicar y cosechar en mis lotes.', icon: 'leaf' },
  { id: 'tecnico', title: 'Técnico / asesor', text: 'Acompaño a varios productores de una cooperativa, gremio o municipio.', icon: 'chart' },
  { id: 'acopio', title: 'Acopio / agroindustria', text: 'Necesito saber cuánta materia prima llegará y cuándo.', icon: 'wheat' },
]

export function RoleSetup() {
  const { completeProfile, munis, profile } = useApp()
  const [name, setName] = useState(profile?.name ?? '')
  const [role, setRole] = useState<Role>('productor')
  const [municipio, setMunicipio] = useState('San Julián')
  const [busy, setBusy] = useState(false)
  const names = munis.map((m) => m.properties.municipio).sort((a, b) => a.localeCompare(b, 'es'))

  return (
    <div className="screen form-screen">
      <span className="eyebrow">Último paso</span>
      <h1 className="display">¿Cómo usarás AgroClima?</h1>
      <div className="stack" style={{ marginTop: 14 }}>
        <label className="field">
          <span>Tu nombre</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre" />
        </label>
        {ROLES.map((r) => (
          <button key={r.id} className={`role-card ${role === r.id ? 'on' : ''}`} onClick={() => setRole(r.id)}>
            <span className="role-ic">
              <Icon name={r.icon} />
            </span>
            <span>
              <strong>{r.title}</strong>
              <small>{r.text}</small>
            </span>
          </button>
        ))}
        <label className="field">
          <span>Municipio principal</span>
          <select value={municipio} onChange={(e) => setMunicipio(e.target.value)}>
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <button
          className="btn btn-primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            await completeProfile({ name: name.trim(), role, municipio })
            setBusy(false)
          }}
        >
          Continuar
        </button>
      </div>
    </div>
  )
}
