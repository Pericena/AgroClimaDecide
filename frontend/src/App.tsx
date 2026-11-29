import { useState } from 'react'
import { AppProvider, useApp } from './AppContext'
import { Icon } from './components/Icons'
import { Spinner } from './components/ui'
import { Welcome, RoleSetup } from './screens/Auth'
import { Detail } from './screens/Detail'
import { Home } from './screens/Home'
import { MapScreen } from './screens/MapScreen'
import { NewField } from './screens/NewField'
import { Profile } from './screens/Profile'
import { TestCase } from './screens/TestCase'
import type { Decision } from './types'

type Tab = 'home' | 'map' | 'test' | 'profile'
type Overlay = { kind: 'detail'; id: Decision['id'] } | { kind: 'new'; muni?: string } | null

function Shell() {
  const { ready, uid, profile, needsProfile, toast } = useApp()
  const [tab, setTab] = useState<Tab>('home')
  const [overlay, setOverlay] = useState<Overlay>(null)
  const [activeId, setActiveId] = useState<string | null>(null)

  let body
  if (!ready) body = <div className="screen"><Spinner label="Cargando AgroClima…" /></div>
  else if (!uid) body = <Welcome />
  else if (needsProfile || !profile) body = <RoleSetup />
  else if (overlay?.kind === 'detail') body = <Detail activeId={activeId} decisionId={overlay.id} onBack={() => setOverlay(null)} />
  else if (overlay?.kind === 'new')
    body = (
      <NewField
        presetMuni={overlay.muni}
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
        {tab === 'home' && <Home activeId={activeId} setActiveId={setActiveId} openDetail={(id) => setOverlay({ kind: 'detail', id })} go={(t) => (t === 'new' ? setOverlay({ kind: 'new' }) : setTab(t))} />}
        {tab === 'map' && (
          <MapScreen
            onUse={(m) => {
              setActiveId('muni:' + m)
              setTab('home')
            }}
            onAdd={(m) => setOverlay({ kind: 'new', muni: m })}
          />
        )}
        {tab === 'test' && <TestCase />}
        {tab === 'profile' && (
          <Profile
            onPick={(id) => {
              setActiveId(id)
              setTab('home')
            }}
          />
        )}
      </>
    )

  const showNav = ready && uid && profile && !overlay
  const canAdd = profile?.role !== 'acopio'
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
            {item('home', 'home', profile?.role === 'acopio' ? 'Zonas' : 'Inicio')}
            {item('map', 'map', 'Mapa')}
            {canAdd && (
              <button className="nav-plus" onClick={() => setOverlay({ kind: 'new' })} aria-label="Nueva parcela">
                <Icon name="plus" size={26} stroke={2.4} />
              </button>
            )}
            {item('test', 'flask', 'Caso 23-24')}
            {item('profile', 'user', 'Perfil')}
          </nav>
        )}
        {toast && <div className="toast">{toast}</div>}
      </div>
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  )
}
