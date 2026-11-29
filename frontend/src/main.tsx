import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './styles.css'
import './auth.css'
import './share.css'
import './map.css'
import './ux.css'
import './compact.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// PWA: service worker solo en producción (evita cachés confusas al desarrollar)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { scope: `${import.meta.env.BASE_URL}app/` })
      .catch((e) => console.warn('Service worker no registrado:', e))
  })
}
