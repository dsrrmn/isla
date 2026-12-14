import { useEffect, useState, useSyncExternalStore } from 'react'
import { getScene, subscribeScene } from '../../game/state/scene.ts'
import { Dock, type Tab } from './Dock.tsx'
import { IslandStage } from './IslandStage.tsx'
import { TabPanel } from './TabPanel.tsx'
import { TopBar } from './TopBar.tsx'
import type { BuildMode } from './ui.tsx'

/** One DOM tree for both layouts; the grid in index.css moves the areas around. */
export function GameScreen() {
  const [tab, setTab] = useState<Tab>('Island')
  const [mode, setMode] = useState<BuildMode>(null)
  // a placement never survives walking through the door
  const scene = useSyncExternalStore(subscribeScene, getScene)
  useEffect(() => setMode(null), [scene])
  // short landscape only: the panel is a drawer over the canvas (index.css)
  const [drawer, setDrawer] = useState(false)
  // placing needs the canvas, so picking something closes the drawer
  useEffect(() => {
    if (mode) setDrawer(false)
  }, [mode])
  return (
    <div className="game" data-drawer={drawer || undefined}>
      <TopBar />
      <IslandStage mode={mode} onMode={setMode} />
      <TabPanel tab={tab} mode={mode} onMode={setMode} />
      <Dock
        tab={tab}
        onSelect={(next) => {
          setDrawer(next !== tab || !drawer)
          setTab(next)
          if (next !== 'Build') setMode(null)
        }}
      />
    </div>
  )
}
