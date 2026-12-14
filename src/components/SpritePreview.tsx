import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { getAtlas } from '../assets/atlas.ts'
import type { BakedSprite } from '../assets/spriteBaker.ts'
import { avatarBodies, avatarTints, type AvatarBody, type AvatarTint } from '../assets/sprites/avatars.ts'
import * as sfx from '../audio/sfx.ts'

const SCALE = 3

const SOUNDS = [
  ['Chop', sfx.sfxChop],
  ['Mine', sfx.sfxMine],
  ['Splash', sfx.sfxSplash],
  ['Crit', sfx.sfxCrit],
  ['Unlock Fog', sfx.sfxUnlockFog],
  ['Coin', sfx.sfxCoin],
  ['Co-op Spawn', sfx.sfxCoopSpawn],
] as const

const BUTTON =
  'min-h-11 min-w-11 cursor-pointer border-4 border-ink bg-plank px-3 py-2 text-sm font-bold text-ink shadow-[0_4px_0_var(--color-bark)] active:translate-y-1 active:shadow-none aria-pressed:bg-gold'

/** Draws one or more baked canvases stacked at integer scale. */
function PixelCanvas({ layers, label }: { layers: HTMLCanvasElement[]; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const width = layers[0].width * SCALE
  const height = layers[0].height * SCALE

  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, width, height)
    for (const layer of layers) ctx.drawImage(layer, 0, 0, width, height)
  }, [layers, width, height])

  return <canvas ref={ref} width={width} height={height} role="img" aria-label={label} />
}

function Card({ name, children }: { name: string; children: ReactNode }) {
  return (
    <figure className="m-0 flex w-32 flex-col items-center justify-end gap-2 border-4 border-ink bg-slate p-2">
      {children}
      <figcaption className="w-full text-center text-[10px] leading-tight break-words text-foam">
        {name}
      </figcaption>
    </figure>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="font-title mb-3 text-[11px] leading-relaxed text-gold">{title}</h2>
      <div className="flex flex-wrap items-stretch gap-2">{children}</div>
    </section>
  )
}

export function SpritePreview() {
  const atlas = getAtlas()
  const muted = useSyncExternalStore(sfx.subscribeMuted, sfx.isMuted)
  const [flash, setFlash] = useState(false)
  const [frame, setFrame] = useState<0 | 1>(0)
  const [body, setBody] = useState<AvatarBody>('male')
  const [hat, setHat] = useState<'none' | keyof typeof atlas.hats>('none')

  useEffect(() => {
    const id = setInterval(() => setFrame((f) => (f === 0 ? 1 : 0)), 500)
    return () => clearInterval(id)
  }, [])

  const pick = (s: BakedSprite) => (flash ? s.flash : s.canvas)
  const soundIcon = muted ? atlas.uiIcons.icon_sound_off : atlas.uiIcons.icon_sound_on

  const worldSheets: [string, Record<string, BakedSprite>][] = [
    ['Terrain', atlas.terrain],
    ['Resource Nodes', atlas.nodes],
    ['Helpers', atlas.helpers],
    ['Props + Landmarks', atlas.landmarks],
    ['Stations + Decor', atlas.structures],
    ['Cabin Furniture + Appliances', atlas.indoor],
    ['Male Avatar', atlas.avatarsMale],
    ['Female Avatar', atlas.avatarsFemale],
    ['Hat Overlays', atlas.hats],
    ['HUD Frames', atlas.uiFrames],
  ]

  // Every "_0" sprite with a "_1" partner is a two-frame animation
  const animations = worldSheets.flatMap(([title, sheet]) =>
    Object.keys(sheet)
      .filter((name) => name.endsWith('_0') && `${name.slice(0, -2)}_1` in sheet)
      .map((name) => {
        const base = name.slice(0, -2)
        const label = title.endsWith('Avatar') ? `${base} ${title.split(' ')[0]}` : base
        return [label, sheet[`${base}_${frame}`]] as const
      }),
  )

  return (
    <>
      <header className="flex shrink-0 items-center justify-between gap-3 border-b-4 border-bark bg-ocean px-3 py-2">
        <h1 className="font-title m-0 text-sm text-foam">ISLA SPRITES</h1>
        <button
          type="button"
          data-audio-toggle
          className={BUTTON}
          onClick={sfx.toggleMuted}
          aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
        >
          <img className="pixelated block" src={soundIcon.url} width={32} height={32} alt="" />
        </button>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
        <Section title="Sound Effects">
          {SOUNDS.map(([label, play]) => (
            <button key={label} type="button" className={BUTTON} onClick={play}>
              {label}
            </button>
          ))}
        </Section>

        <Section title="View">
          <button
            type="button"
            className={BUTTON}
            aria-pressed={flash}
            onClick={() => setFlash((v) => !v)}
          >
            Hit Flash
          </button>
        </Section>

        <Section title="Animations">
          {animations.map(([name, sprite]) => (
            <Card key={name} name={name}>
              <PixelCanvas layers={[pick(sprite)]} label={name} />
            </Card>
          ))}
        </Section>

        {worldSheets.map(([title, sheet]) => (
          <Section key={title} title={title}>
            {Object.entries(sheet).map(([name, sprite]) => (
              <Card key={name} name={name}>
                <PixelCanvas layers={[pick(sprite)]} label={name} />
              </Card>
            ))}
          </Section>
        ))}

        <Section title="Avatar Tints + Hats">
          {(Object.keys(avatarBodies) as AvatarBody[]).map((option) => (
            <button
              key={option}
              type="button"
              className={BUTTON}
              aria-pressed={body === option}
              onClick={() => setBody(option)}
            >
              {option}
            </button>
          ))}
          <div className="basis-full" />
          {(['none', ...Object.keys(atlas.hats)] as (typeof hat)[]).map((option) => (
            <button
              key={option}
              type="button"
              className={BUTTON}
              aria-pressed={hat === option}
              onClick={() => setHat(option)}
            >
              {option}
            </button>
          ))}
          <div className="basis-full" />
          {(Object.keys(avatarTints) as AvatarTint[]).flatMap((tint) =>
            Object.entries(atlas.tintedAvatars[body][tint]).map(([name, sprite]) => (
              <Card key={`${name}@${tint}`} name={`${name} ${tint}`}>
                <PixelCanvas
                  layers={
                    hat === 'none' ? [pick(sprite)] : [pick(sprite), pick(atlas.hats[hat])]
                  }
                  label={`${name} ${tint}`}
                />
              </Card>
            )),
          )}
        </Section>

        <Section title="UI + Emote Icons (data URL)">
          {Object.entries(atlas.uiIcons).map(([name, sprite]) => (
            <Card key={name} name={name}>
              <img
                className="pixelated"
                src={flash ? sprite.flash.toDataURL() : sprite.url}
                width={sprite.size * SCALE}
                height={sprite.size * SCALE}
                alt={name}
              />
            </Card>
          ))}
        </Section>
      </main>
    </>
  )
}
