/** Procedural retro SFX. Silent until the first user interaction (mobile autoplay policy). */

let ctx: AudioContext | null = null
let master: GainNode | null = null
let userMuted = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((fn) => fn())

export const isMuted = (): boolean => ctx === null || userMuted

export function subscribeMuted(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function unlock(): void {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0.5
    master.connect(ctx.destination)
    emit()
  }
  if (ctx.state === 'suspended') void ctx.resume()
}

/** Elements marked data-audio-toggle are skipped so their own click decides the state. */
export function initAudioUnlock(): void {
  const onGesture = (e: Event) => {
    if (e.target instanceof Element && e.target.closest('[data-audio-toggle]')) return
    unlock()
  }
  for (const type of ['pointerup', 'touchend', 'keydown']) {
    window.addEventListener(type, onGesture, { capture: true })
  }
}

export function toggleMuted(): void {
  userMuted = ctx ? !userMuted : false
  unlock()
  emit()
}

interface Voice {
  at?: number
  dur: number
  gain?: number
  from: number
  to?: number
}

/** Quick attack, exponential decay envelope feeding the master bus. */
function envelope(audio: AudioContext, start: number, dur: number, peak: number, attack = 0.005) {
  const env = audio.createGain()
  env.gain.setValueAtTime(0.0001, start)
  env.gain.exponentialRampToValueAtTime(peak, start + attack)
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  env.connect(master!)
  return env
}

function tone(type: OscillatorType, { at = 0, dur, gain = 0.3, from, to = from }: Voice): void {
  const audio = ctx!
  const start = audio.currentTime + at
  const osc = audio.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(from, start)
  osc.frequency.exponentialRampToValueAtTime(to, start + dur)
  osc.connect(envelope(audio, start, dur, gain))
  osc.start(start)
  osc.stop(start + dur)
}

function noise(
  filterType: BiquadFilterType,
  { at = 0, dur, gain = 0.3, from, to = from }: Voice,
  attack?: number,
): void {
  const audio = ctx!
  const start = audio.currentTime + at
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * dur), audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

  const source = audio.createBufferSource()
  source.buffer = buffer
  const filter = audio.createBiquadFilter()
  filter.type = filterType
  filter.frequency.setValueAtTime(from, start)
  filter.frequency.exponentialRampToValueAtTime(to, start + dur)
  source.connect(filter).connect(envelope(audio, start, dur, gain, attack))
  source.start(start)
}

const sound = (play: () => void) => (): void => {
  if (isMuted()) return
  unlock()
  play()
}

export const sfxChop = sound(() => {
  tone('triangle', { from: 240, to: 70, dur: 0.12, gain: 0.6 })
  noise('lowpass', { from: 1200, to: 300, dur: 0.09, gain: 0.35, at: 0.01 })
})

export const sfxMine = sound(() => {
  tone('square', { from: 1760, to: 1650, dur: 0.1, gain: 0.18 })
  tone('square', { from: 2637, dur: 0.07, gain: 0.1 })
})

export const sfxSplash = sound(() => {
  noise('bandpass', { from: 500, to: 2600, dur: 0.18, gain: 0.5 })
  noise('bandpass', { from: 2200, to: 350, dur: 0.35, gain: 0.35, at: 0.1 })
})

export const sfxCast = sound(() => {
  noise('bandpass', { from: 1800, to: 600, dur: 0.16, gain: 0.28 })
  noise('bandpass', { from: 700, to: 2200, dur: 0.14, gain: 0.32, at: 0.18 })
})

export const sfxBite = sound(() => {
  // Crisp double-bubble alert chime (E6 -> A6)
  tone('triangle', { from: 1318.51, to: 1567.98, dur: 0.09, gain: 0.32 })
  tone('square', { from: 1760, dur: 0.14, gain: 0.18, at: 0.08 })
})

export const sfxBlocked = sound(() => {
  // Soft low thud when a tile has no valid A* path
  tone('triangle', { from: 120, to: 65, dur: 0.11, gain: 0.4 })
})

export const sfxCrit = sound(() => {
  // C5 -> E5 -> G5
  ;[523.25, 659.25, 783.99].forEach((freq, i) => {
    tone('square', { from: freq, dur: i === 2 ? 0.3 : 0.12, gain: 0.18, at: i * 0.075 })
  })
})

export const sfxUnlockFog = sound(() => {
  noise('lowpass', { from: 200, to: 2400, dur: 1.1, gain: 0.3 }, 0.5)
  // warm fifth: C4 + G4
  tone('triangle', { from: 261.63, dur: 1.1, gain: 0.25, at: 0.2 })
  tone('triangle', { from: 392, dur: 1.1, gain: 0.2, at: 0.2 })
})

export const sfxCoin = sound(() => {
  // B5 -> E6
  tone('square', { from: 987.77, dur: 0.08, gain: 0.18 })
  tone('square', { from: 1318.51, dur: 0.3, gain: 0.18, at: 0.08 })
})

export const sfxChat = sound(() => {
  // Soft two-note chime (G5 -> C6) for incoming partner chat messages
  tone('sine', { from: 783.99, dur: 0.09, gain: 0.11 })
  tone('sine', { from: 1046.5, dur: 0.14, gain: 0.09, at: 0.07 })
})

// ---- the retro radio ---------------------------------------------------------

/** C major pentatonic, two octaves. */
const PENTATONIC = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880]
const BEAT = 0.48
let radio: ReturnType<typeof setInterval> | undefined
let step = 4

export const isRadioOn = (): boolean => radio !== undefined

export function stopRadio(): void {
  clearInterval(radio)
  radio = undefined
}

/** A slow wandering chime; it stays quiet while muted or while the tab is hidden. */
export function toggleRadio(): void {
  if (radio !== undefined) return stopRadio()
  let beat = 0
  radio = setInterval(() => {
    if (isMuted() || document.hidden) return
    step = Math.max(0, Math.min(PENTATONIC.length - 1, step + Math.floor(Math.random() * 5) - 2))
    tone('sine', { from: PENTATONIC[step], dur: 1.2, gain: 0.14 })
    if (beat++ % 4 === 0) tone('triangle', { from: PENTATONIC[step % 5] / 2, dur: 1.8, gain: 0.09 })
  }, BEAT * 1000)
}

export const sfxCoopSpawn = sound(() => {
  // Bell fanfare: each note carries an inharmonic partial for the metallic ring
  ;[783.99, 1046.5, 1318.51, 1567.98].forEach((freq, i) => {
    const at = i * 0.12
    const dur = i === 3 ? 0.9 : 0.35
    tone('sine', { from: freq, dur, gain: 0.3, at })
    tone('sine', { from: freq * 2.76, dur: dur * 0.5, gain: 0.08, at })
  })
})
