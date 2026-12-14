/** Settings, online only: your name, both players' gather totals and sign out. */
import { useState } from 'react'
import { RESOURCES } from '../../game/config/economy.ts'
import { supabase } from '../../game/state/storageAdapter.ts'
import { dispatch, flush, useIslaStore } from '../../game/state/useIslaStore.ts'
import { PixelButton } from './ui.tsx'

const HAND_GATHERED = RESOURCES.filter(({ key }) => ['wood', 'stone', 'fish'].includes(key))
const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname)

export function ProfileSection() {
  const { shared } = useIslaStore()
  const mine = shared!.players.find((p) => p.id === shared!.me)!
  const [name, setName] = useState(mine.name)
  const [status, setStatus] = useState('')
  const [geodeStatus, setGeodeStatus] = useState('')

  async function signOut(): Promise<void> {
    await flush()
    // close the live channels first, so nothing refetches without a session
    await supabase!.removeAllChannels()
    await supabase!.rpc('heartbeat', { p_active: false })
    await supabase!.auth.signOut({ scope: 'local' })
    window.location.reload()
  }

  return (
    <>
      <h3 className="mt-0 mb-1.5 text-xs">Profile</h3>
      <form
        className="mb-2 flex items-center gap-1.5"
        onSubmit={async (e) => {
          e.preventDefault()
          setStatus((await dispatch({ type: 'profile', name })) ? 'Saved' : 'Could not save')
        }}
      >
        <input
          className="min-h-11 min-w-0 flex-1 border-2 border-bark bg-foam px-2 font-[inherit] text-base text-ink"
          aria-label="Display name"
          maxLength={16}
          value={name}
          onChange={(e) => {
            // the server accepts the same characters
            setName(e.target.value.replace(/[^A-Za-z0-9 _-]/g, ''))
            setStatus('')
          }}
        />
        <PixelButton type="submit" disabled={!name.trim()}>
          Save
        </PixelButton>
      </form>
      <p className="m-0 mb-1" role="status">
        {status}
      </p>

      <h3 className="mb-1.5 text-xs">Gathered by hand</h3>
      <table className="mb-2 w-full text-left" data-stats>
        <thead>
          <tr>
            <th>Islander</th>
            {HAND_GATHERED.map((r) => (
              <th key={r.key}>{r.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shared!.players.map((player) => (
            <tr key={player.id} data-player={player.id === shared!.me ? 'me' : 'partner'}>
              <td>{player.name}</td>
              {HAND_GATHERED.map((r) => (
                <td key={r.key}>{player.stats[r.key] ?? 0}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mb-2 flex flex-wrap gap-1.5">
        <PixelButton onClick={() => void signOut()}>Sign out</PixelButton>
        {isLocalhost && (
          // needs both players online and islands.allow_dev_events set to true
          <PixelButton
            onClick={async () => {
              setGeodeStatus('')
              if (await dispatch({ type: 'geodeStart', dev: true })) return
              setGeodeStatus('No geode: both players must be here, none may be waiting, and allow_dev_events must be true.')
            }}
          >
            Drop test geode
          </PixelButton>
        )}
      </div>
      {geodeStatus && (
        <p className="mt-0" role="status">
          {geodeStatus}
        </p>
      )}
    </>
  )
}
