import { getAtlas } from '../../assets/atlas.ts'

const TABS = [
  ['Island', 'icon_island'],
  ['Helpers', 'icon_helper'],
  ['Build', 'icon_build'],
  ['Settings', 'icon_settings'],
] as const

export type Tab = (typeof TABS)[number][0]

export function Dock({ tab, onSelect }: { tab: Tab; onSelect: (tab: Tab) => void }) {
  const { uiIcons } = getAtlas()
  return (
    <nav className="grid grid-cols-4 gap-1.5 border-t-4 border-bark bg-ocean p-1.5 [grid-area:dock] desk:border-t-0 desk:border-b-4 mland:flex mland:flex-col mland:justify-center mland:border-t-0 mland:border-l-4 mland:p-0.5">
      {TABS.map(([name, icon]) => (
        <button
          key={name}
          type="button"
          className={`frame ${tab === name ? 'frame-active' : 'frame-button'} flex min-h-14 min-w-11 cursor-pointer flex-col items-center justify-center p-0 text-[11px] text-ink`}
          aria-current={tab === name ? 'page' : undefined}
          onClick={() => onSelect(name)}
        >
          <img className="pixelated" src={uiIcons[icon].url} width={32} height={32} alt="" />
          <span className="mland:sr-only">{name}</span>
        </button>
      ))}
    </nav>
  )
}
