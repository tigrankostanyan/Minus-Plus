export type ChimeType = 'cart' | 'wish' | 'remove' | 'info' | 'success' | 'update' | 'error' | 'none'

const SOUND_URLS: Record<Exclude<ChimeType, 'none'>, string> = {
  cart: '/sounds/pop.mp3?v=2',
  wish: '/sounds/pop.mp3?v=2',
  info: '/sounds/pop.mp3?v=2',
  update: '/sounds/pop.mp3?v=2',
  success: '/sounds/success.mp3?v=2',
  remove: '/sounds/remove.mp3?v=2',
  error: '/sounds/remove.mp3?v=2',
}

const MAX_AUDIO_POOL = 3
const AUDIO_THROTTLE_MS = 50

const audioPools = new Map<string, HTMLAudioElement[]>()
const lastPlayedAtByUrl = new Map<string, number>()

function playAudioFile(url: string): void {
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
      playPromise.catch(() => {})
    }
  } catch {
    // Ignore autoplay/audio errors silently
  }
}

export function playCartChime(type: ChimeType = 'cart'): void {
  if (typeof window === 'undefined' || type === 'none') return
  const soundUrl = SOUND_URLS[type] ?? SOUND_URLS.success
  playAudioFile(soundUrl)
}

export function playRemoveSound(): void {
  playCartChime('remove')
}
