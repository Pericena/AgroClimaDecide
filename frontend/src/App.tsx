import { useEffect, useState } from 'react'
import { AlertsProvider } from './AlertsContext'
import { AppProvider, useApp } from './AppContext'
import { AlertBanner, AlertCenter } from './components/AlertCenter'
import { Icon } from './components/Icons'
import { HelpSheet, Tour } from './components/Help'
import { usePwa } from './components/pwa'
import { Spinner } from './components/ui'
import { Welcome, RoleSetup } from './screens/Auth'
import { Admin } from './screens/Admin'
import { Detail } from './screens/Detail'
import { Home } from './screens/Home'
import { MapScreen } from './screens/MapScreen'
import { NewField } from './screens/NewField'
import { Notifications } from './screens/Notifications'
import { Profile } from './screens/Profile'
import { Analytics } from './screens/Analytics'
import type { Decision } from './types'

type Tab = 'home' | 'map' | 'test' | 'profile'
type Overlay = { kind: 'detail'; id: Decision['id'] } | { kind: 'notify' } | { kind: 'new'; muni?: string; coords?: { lat: number; lon: number } } | null

function Shell() {
  const { ready, uid, profile, needsProfile, toast } = useApp()
  const [tab, setTab] = useState<Tab>('home')
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [help, setHelp] = useState(false)
  const [tour, setTour] = useState(false)
  const [center, setCenter] = useState(false)
  const { online } = usePwa()

  // Accesos directos de la PWA (?tab=map) y guía de primer uso
  useEffect(() => {
    const t = new URLSearchParams(location.search).get('tab')
    if (t === 'map' || t === 'test' || t === 'profile') setTab(t)
  }, [])
  useEffect(() => {
    if (uid && profile && !localStorage.getItem('agro:tour:v1')) setTour(true)
  }, [uid, profile])
  const closeTour = () => {
    localStorage.setItem('agro:tour:v1', '1')
    setTour(false)
  }

  let body
  if (!ready) body = <div className="screen"><Spinner label="Cargando AgroClima…" /></div>
  else if (!uid) body = <Welcome />
  else if (needsProfile || !profile) body = <RoleSetup />
  else if (overlay?.kind === 'detail') body = <Detail activeId={activeId} decisionId={overlay.id} onBack={() => setOverlay(null)} />
  else if (overlay?.kind === 'notify') body = <Notifications onBack={() => setOverlay(null)} />
  else if (overlay?.kind === 'new')
    body = (
      <NewField
        presetMuni={overlay.muni}
        presetCoords={overlay.coords}
        onDone={(id) => {
          if (id) {
            setActiveId(id)
            setTab('home')
          }
          setOverlay(null)
        }}
      />
    )
  else
    body = (
      <>
        {tab === 'home' && profile?.role === 'admin' && <Admin />}
        {tab === 'home' && profile?.role !== 'admin' && <Home activeId={activeId} setActiveId={setActiveId} openDetail={(id) => setOverlay({ kind: 'detail', id })} go={(t) => (t === 'new' ? setOverlay({ kind: 'new' }) : t === 'notify' ? setOverlay({ kind: 'notify' }) : setTab(t))} onHelp={() => setHelp(true)} onAlerts={() => setCenter(true)} />}
        {tab === 'map' && (
          <MapScreen
            onUse={(m) => {
              setActiveId('muni:' + m)
              setTab('home')
            }}
            onAdd={(m, c) => setOverlay({ kind: 'new', muni: m, coords: c })}
          />
        )}
        {tab === 'test' && <Analytics />}
        {tab === 'profile' && (
          <Profile
            onHelp={() => setHelp(true)}
            onNotify={() => setOverlay({ kind: 'notify' })}
            onPick={(id) => {
              setActiveId(id)
              setTab('home')
            }}
          />
        )}
      </>
    )

  const showNav = ready && uid && profile && !overlay
  const canAdd = profile?.role !== 'acopio' && profile?.role !== 'admin'
  const item = (t: Tab, icon: string, label: string) => (
    <button className={`nav-item ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)} aria-label={label}>
      <Icon name={icon} />
      <span>{label}</span>
    </button>
  )

  return (
    <div className="stage">
      <div className="phone">
        <div className={`content ${tab === 'map' && showNav ? 'no-pad' : ''}`}>{body}</div>
        {showNav && (
          <nav className="nav">
            {item('home', 'home', profile?.role === 'acopio' ? 'Zonas' : profile?.role === 'admin' ? 'Panel' : 'Inicio')}
            {item('map', 'map', 'Mapa')}
            {canAdd && (
              <button className="nav-plus" onClick={() => setOverlay({ kind: 'new' })} aria-label="Registrar mi lote">
                <Icon name="plus" size={26} stroke={2.4} />
              </button>
            )}
            {item('test', 'chart', 'Analítica')}
            {item('profile', 'user', 'Perfil')}
          </nav>
        )}
        {!online && <div className="offline" role="status">Sin conexión: mostrando los últimos datos guardados</div>}
        {help && <HelpSheet onClose={() => setHelp(false)} onTour={() => { setHelp(false); setTour(true) }} />}
        {tour && <Tour onDone={closeTour} />}
        {center && <AlertCenter onClose={() => setCenter(false)} onSettings={() => { setCenter(false); setOverlay({ kind: 'notify' }) }} />}
        {ready && uid && profile && <AlertBanner onOpen={() => setCenter(true)} />}
        {toast && <div className="toast" role="status">{toast}</div>}
      </div>
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <AlertsProvider>
        <Shell />
      </AlertsProvider>
    </AppProvider>
  )
}
