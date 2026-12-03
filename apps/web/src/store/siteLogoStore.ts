import { useSyncExternalStore } from 'react'

const UNSET = '__UNSET__'

let liveLogoUrl: string | null | typeof UNSET = UNSET
const listeners = new Set<() => void>()

function emitChange() {
  for (const listener of listeners) {
    listener()
  }
}

export function setLiveSiteLogoUrl(url: string | null): void {
  if (liveLogoUrl === url) return
  liveLogoUrl = url
  emitChange()
}

export function hasLiveSiteLogoOverride(): boolean {
  return liveLogoUrl !== UNSET
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getSnapshot = () => (liveLogoUrl === UNSET ? undefined : liveLogoUrl)
const getServerSnapshot = (): string | null | undefined => undefined

export function useLiveSiteLogoUrl(): string | null | undefined {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
