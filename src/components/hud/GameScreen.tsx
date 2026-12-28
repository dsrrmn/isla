import { useEffect, useState, useSyncExternalStore } from 'react'
import { getScene, subscribeScene } from '../../game/state/scene.ts'
import { Dock, type Tab } from './Dock.tsx'
import { IslandStage } from './IslandStage.tsx'
import { TabPanel } from './TabPanel.tsx'
import type { BuildMode } from './ui.tsx'

/** Full-height island canvas with a slim dock and slide-up bottom sheet on mobile portrait/landscape. */
export function GameScreen() {
  const [tab, setTab] = useState<Tab>('Island')
  const [mode, setMode] = useState<BuildMode>(null)
  // a placement never survives walking through the door
  const scene = useSyncExternalStore(subscribeScene, getScene)
  useEffect(() => setMode(null), [scene])
  // mobile portrait & short landscape: the panel is a floating sheet/drawer over the canvas
  const [drawer, setDrawer] = useState(false)
  // placing needs the full canvas, so picking something collapses the sheet
  useEffect(() => {
    if (mode) setDrawer(false)
  }, [mode])
  return (
    <div className="game" data-drawer={drawer || undefined}>
      <IslandStage mode={mode} onMode={setMode} />
      <TabPanel tab={tab} mode={mode} onMode={setMode} onClose={() => setDrawer(false)} />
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
