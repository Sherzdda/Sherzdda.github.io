import '@fontsource-variable/inter'
import '@fontsource-variable/noto-naskh-arabic'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

declare global { interface Window { __swWaiting?: ServiceWorker | null } }
createRoot(document.getElementById('root')!).render(<App />)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const hadController = !!navigator.serviceWorker.controller
  const tell = (w: ServiceWorker | null) => { if (w && navigator.serviceWorker.controller) { window.__swWaiting = w; window.dispatchEvent(new Event('sw-update')) } }
  void navigator.serviceWorker.register('/sw.js').then(r => {
    tell(r.waiting)
    r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') tell(w) }) })
    setInterval(() => void r.update().catch(() => {}), 3600_000)
  }).catch(e => console.error('service worker', e))
  let reloaded = false
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload() } })
}
