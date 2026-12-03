import { useSyncExternalStore } from 'react'

export type InfoModalTab = 'about' | 'delivery'

let activeTab: InfoModalTab | null = null
const listeners = new Set<() => void>()

function emitChange() {
  for (const listener of listeners) {
    listener()
  }
}

export function setInfoModalTab(tab: InfoModalTab | null): void {
  if (activeTab === tab) return
  activeTab = tab
  emitChange()
}

export function openInfoModal(tab: InfoModalTab): void {
  if (activeTab === tab) return
  activeTab = tab
  emitChange()
}

export function closeInfoModal(): void {
  setInfoModalTab(null)
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getSnapshot = () => activeTab
const getServerSnapshot = (): InfoModalTab | null => null

export function useInfoModalTab(): InfoModalTab | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
