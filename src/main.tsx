import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { getAtlas } from './assets/atlas.ts'
import { initAudioUnlock } from './audio/sfx.ts'
import './index.css'

// Bake all sprites at boot and hand the HUD frames to CSS
for (const [name, sprite] of Object.entries(getAtlas().uiFrames)) {
  document.documentElement.style.setProperty(`--${name}`, `url(${sprite.url})`)
}
initAudioUnlock()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
