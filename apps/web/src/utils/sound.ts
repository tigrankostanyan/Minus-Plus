export type ChimeType = 'cart' | 'wish' | 'remove' | 'info' | 'success' | 'error' | 'none'

const SOUND_URLS: Partial<Record<ChimeType, string>> = {
  cart: '/sounds/pop.mp3',
  wish: '/sounds/pop.mp3',
  remove: '/sounds/remove.mp3',
}

const MAX_AUDIO_POOL = 3
const AUDIO_THROTTLE_MS = 50
const AUDIO_CTX_IDLE_SUSPEND_MS = 3000

let audioCtx: AudioContext | null = null
let audioCtxSuspendTimer: number | null = null
let resumeInFlight = false
const audioPools = new Map<string, HTMLAudioElement[]>()
const lastPlayedAtByUrl = new Map<string, number>()

const CHIME_MELODIES: Record<Exclude<ChimeType, 'none'>, { freqs: number[]; gain: number }> = {
  cart: { freqs: [587.33, 880], gain: 0.13 },
  wish: { freqs: [659.25, 987.77], gain: 0.13 },
  remove: { freqs: [440, 329.63], gain: 0.11 },
  info: { freqs: [523.25, 783.99], gain: 0.11 },
  success: { freqs: [523.25, 659.25, 783.99], gain: 0.11 },
  error: { freqs: [392.0, 311.13], gain: 0.1 },
}

function scheduleAutoSuspend(ctx: AudioContext) {
  if (audioCtxSuspendTimer !== null) {
    window.clearTimeout(audioCtxSuspendTimer)
  }
  audioCtxSuspendTimer = window.setTimeout(() => {
    audioCtxSuspendTimer = null
    if (ctx.state === 'running') {
      void ctx.suspend().catch(() => {})
    }
  }, AUDIO_CTX_IDLE_SUSPEND_MS)
}

function scheduleNotes(ctx: AudioContext, freqs: number[], peakGain: number) {
  const now = ctx.currentTime + 0.01

  freqs.forEach((freq, idx) => {
    const start = now + idx * 0.075
    const duration = idx === freqs.length - 1 ? 0.24 : 0.14
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, start)

    gain.gain.setValueAtTime(0.001, start)
    gain.gain.linearRampToValueAtTime(peakGain, start + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0008, start + duration)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(start)
    osc.stop(start + duration + 0.02)
  })
  scheduleAutoSuspend(ctx)
}

function playSynthChime(type: Exclude<ChimeType, 'none'>): void {
  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtor) return

    if (!audioCtx) audioCtx = new AudioCtor()
    const { freqs, gain } = CHIME_MELODIES[type] ?? CHIME_MELODIES.info

    if (audioCtx.state === 'suspended') {
      // Never stack dozens of pending chimes while AudioContext is suspended by autoplay policy
      if (resumeInFlight) return
      resumeInFlight = true
      const ctx = audioCtx
      void ctx
        .resume()
        .then(() => {
          resumeInFlight = false
          if (ctx.state === 'running') {
            scheduleNotes(ctx, freqs, gain)
          }
        })
        .catch(() => {
          resumeInFlight = false
        })
      return
    }

    scheduleNotes(audioCtx, freqs, gain)
  } catch {
    return
  }
}

function playAudioFile(url: string, fallbackType: Exclude<ChimeType, 'none'>): void {
  try {
    const now = Date.now()
    const lastPlayed = lastPlayedAtByUrl.get(url) ?? 0
    if (now - lastPlayed < AUDIO_THROTTLE_MS) return
    lastPlayedAtByUrl.set(url, now)

    let pool = audioPools.get(url)
    if (!pool) {
      const base = new Audio(url)
      base.preload = 'auto'
      base.volume = 0.65
      pool = [base]
      audioPools.set(url, pool)
    }

    let player = pool.find((el) => el.paused || el.ended)
    if (!player) {
      if (pool.length < MAX_AUDIO_POOL) {
        player = pool[0].cloneNode(true) as HTMLAudioElement
        pool.push(player)
      } else {
        player = pool[0]
      }
    }

    player.volume = 0.65
    player.currentTime = 0
    const playPromise = player.play()
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        playSynthChime(fallbackType)
      })
    }
  } catch {
    playSynthChime(fallbackType)
  }
}

export function playCartChime(type: ChimeType = 'cart'): void {
  if (typeof window === 'undefined' || type === 'none') return
  const soundUrl = SOUND_URLS[type]
  if (soundUrl) {
    playAudioFile(soundUrl, type)
    return
  }
  playSynthChime(type)
}

export function playRemoveSound(): void {
  playCartChime('remove')
}
