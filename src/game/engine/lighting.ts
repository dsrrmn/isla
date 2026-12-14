/** Day, golden hour and night (SPRITES.md section 5): the phase, the preview choice and the overlay. */
import { PALETTE } from '../../assets/palette.ts'
import type { Point } from '../config/mapLayout.ts'

export type Phase = 'day' | 'golden' | 'night'
export const LIGHT_CHOICES = ['auto', 'day', 'golden_hour', 'night'] as const
export type LightChoice = (typeof LIGHT_CHOICES)[number]

export const phaseAt = (hour: number): Phase =>
  hour >= 19 || hour < 6 ? 'night' : hour >= 17 ? 'golden' : 'day'

// a per-device preview setting, never part of the shared island
const KEY = 'isla-light'
const listeners = new Set<() => void>()
let choice: LightChoice = 'auto'
try {
  const stored = localStorage.getItem(KEY) as LightChoice
  if (LIGHT_CHOICES.includes(stored)) choice = stored
} catch {
  // storage blocked: the choice lasts until reload
}

export const getLightChoice = (): LightChoice => choice
export function subscribeLight(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export function setLightChoice(next: LightChoice): void {
  choice = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // see above
  }
  listeners.forEach((fn) => fn())
}

export function currentPhase(now = new Date()): Phase {
  if (choice === 'auto') return phaseAt(now.getHours())
  return choice === 'golden_hour' ? 'golden' : choice
}

export interface Light extends Point {
  /** logical px */
  radius: number
}

export interface Scene {
  /** visible area in logical px, with a margin for screen shake */
  view: { x: number; y: number; width: number; height: number }
  lights: Light[]
  /** open tiles the fireflies hover over */
  spots: Point[]
  time: number
}

const FIREFLIES = 14
const DARK = 'rgba(20, 26, 58, 0.42)'

/** Draws over the world in logical coordinates; UI drawn afterwards stays bright. */
export function createLighting(ctx: CanvasRenderingContext2D) {
  // at logical resolution, so the light pools keep chunky pixel edges
  let mask: HTMLCanvasElement | null = null

  function glow(
    target: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    inner: string,
    middle: string,
  ): void {
    const gradient = target.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, inner)
    gradient.addColorStop(0.55, middle)
    gradient.addColorStop(1, 'rgba(0,0,0,0)')
    target.fillStyle = gradient
    target.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }

  return function draw(phase: Phase, { view, lights, spots, time }: Scene): void {
    if (phase === 'day') return
    const { x, y, width, height } = view
    ctx.save()
    if (phase === 'golden') {
      ctx.globalCompositeOperation = 'multiply'
      ctx.fillStyle = 'rgba(255, 160, 80, 0.16)'
      ctx.fillRect(x, y, width, height)
      ctx.restore()
      return
    }

    // with no lamp in sight the dark is one flat rectangle, much cheaper than the mask
    if (!lights.length) {
      ctx.fillStyle = DARK
      ctx.fillRect(x, y, width, height)
    } else {
      mask ??= document.createElement('canvas')
      if (mask.width !== width || mask.height !== height) {
        mask.width = width
        mask.height = height
      }
      const m = mask.getContext('2d')!
      m.globalCompositeOperation = 'source-over'
      m.clearRect(0, 0, width, height)
      m.fillStyle = DARK
      m.fillRect(0, 0, width, height)
      m.globalCompositeOperation = 'destination-out'
      for (const light of lights) {
        glow(m, light.x - x, light.y - y, light.radius, 'rgba(0,0,0,1)', 'rgba(0,0,0,0.6)')
      }
      ctx.drawImage(mask, x, y)
  
    }

    ctx.globalCompositeOperation = 'lighter'
    for (const light of lights) {
      glow(ctx, light.x, light.y, light.radius, 'rgba(255,190,80,0.28)', 'rgba(255,150,60,0.1)')
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = PALETTE.Y
    for (let i = 0; i < FIREFLIES && spots.length; i++) {
      const at = spots[(i * 37 + 11) % spots.length]
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 2 + i * 3)
      ctx.fillRect(
        Math.round(at.x * 16 + 7 + Math.sin(time * 0.6 + i * 1.7) * 7),
        Math.round(at.y * 16 + 7 + Math.cos(time * 0.45 + i * 2.3) * 6),
        2,
        2,
      )
    }
    ctx.restore()
  }
}
