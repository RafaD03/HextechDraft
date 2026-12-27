import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { OverlayApp } from './components/OverlayApp.tsx'

const isOverlayMode =
  new URLSearchParams(window.location.search).get('overlay') === '1'

if (isOverlayMode) {
  document.documentElement.classList.add('overlay-window')
  document.body.classList.add('overlay-window')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isOverlayMode ? <OverlayApp /> : <App />}</StrictMode>
)
