import { lazy, Suspense } from 'react'
import { AuthGate } from './components/AuthGate.tsx'
import { GameScreen } from './components/hud/GameScreen.tsx'
import { supabase } from './game/state/storageAdapter.ts'

// Sprite and SFX inspection screen, ?sprites=1 on the dev server only: left out of production
const SpritePreview = import.meta.env.DEV
  ? lazy(() =>
      import('./components/SpritePreview.tsx').then((m) => ({ default: m.SpritePreview })),
    )
  : null
const showSprites = new URLSearchParams(window.location.search).get('sprites') === '1'

/** Mobile-safe viewport shell: fixed to the dynamic viewport height, children scroll inside. */
export function App() {
  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
      {showSprites && SpritePreview ? (
        <Suspense>
          <SpritePreview />
        </Suspense>
      ) : supabase ? (
        <AuthGate>
          <GameScreen />
        </AuthGate>
      ) : (
        <GameScreen />
      )}
    </div>
  )
}
