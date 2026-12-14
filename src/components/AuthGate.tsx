/** Private login for the two accounts. There is no sign-up: users are created in the dashboard. */
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { supabase } from '../game/state/storageAdapter.ts'
import { startTogether } from '../game/state/together.ts'
import { connect } from '../game/state/useIslaStore.ts'
import { PixelButton } from './hud/ui.tsx'

const INPUT = 'mb-2 block min-h-11 w-full border-2 border-bark bg-foam px-2 font-[inherit] text-base text-ink'

// connecting twice would open the Realtime channels twice (StrictMode runs effects twice)
let joining: Promise<void> | null = null
const join = () => (joining ??= connect().then(startTogether))

function Panel({ children }: { children: ReactNode }) {
  return (
    <main className="grid h-full place-items-center overflow-y-auto bg-ocean p-3">
      <div className="frame frame-panel w-full max-w-xs text-xs text-ink">
        <div className="p-2">
          <h1 className="font-title mt-0 mb-3 text-base">Isla</h1>
          {children}
        </div>
      </div>
    </main>
  )
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<'checking' | 'login' | 'joining' | 'ready' | 'stranger'>('checking')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function enter(): Promise<void> {
    setPhase('joining')
    try {
      await join()
      setPhase('ready')
    } catch (failure) {
      console.warn('Isla: could not join the island', failure)
      joining = null
      const reason = String(failure)
      setError(
        reason.includes('UNAUTHORIZED')
          ? ''
          : reason.includes('OLD_SERVER')
            ? 'The database is older than the game. In supabase/migrations, run 001_init.sql, 002_world_and_cabin.sql, 003_resources.sql and 004_farming.sql in that order, then press Retry.'
            : 'Could not reach the island.',
      )
      setPhase('stranger')
    }
  }

  // a session that expires or is signed out in another tab goes back to the gate
  useEffect(() => {
    if (phase !== 'ready') return
    const { data } = supabase!.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') window.location.reload()
    })
    return () => data.subscription.unsubscribe()
  }, [phase])

  // Supabase keeps the session, so a returning player goes straight in
  useEffect(() => {
    void supabase!.auth.getSession().then(({ data }) => {
      if (data.session) void enter()
      else setPhase('login')
    })
  }, [])

  async function signIn(event: FormEvent): Promise<void> {
    event.preventDefault()
    setBusy(true)
    setError('')
    const { error: failure } = await supabase!.auth.signInWithPassword({
      email: `${username.trim().toLowerCase()}@isla.local`,
      password,
    })
    setBusy(false)
    if (!failure) return void enter()
    setError(failure.status === 400 ? 'Wrong username or password.' : 'Could not reach the server.')
  }

  if (phase === 'ready') return children
  if (phase === 'checking' || phase === 'joining') {
    return (
      <Panel>
        <p role="status">Rowing to the island...</p>
      </Panel>
    )
  }
  if (phase === 'stranger') {
    return (
      <Panel>
        <p role="alert">{error || 'This account is not part of an island yet. Run the seed block in 001_init.sql.'}</p>
        <div className="flex gap-1.5">
          <PixelButton active onClick={() => window.location.reload()}>
            Retry
          </PixelButton>
          <PixelButton
            onClick={async () => {
              await supabase!.auth.signOut({ scope: 'local' })
              window.location.reload()
            }}
          >
            Sign out
          </PixelButton>
        </div>
      </Panel>
    )
  }
  return (
    <Panel>
      <form onSubmit={signIn}>
        <label>
          Username
          <input
            className={INPUT}
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <label>
          Password
          <input
            className={INPUT}
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <p className="m-0 mb-2" role="alert">
          {error}
        </p>
        <PixelButton type="submit" active disabled={busy}>
          {busy ? 'Checking...' : 'Sign in'}
        </PixelButton>
      </form>
    </Panel>
  )
}
