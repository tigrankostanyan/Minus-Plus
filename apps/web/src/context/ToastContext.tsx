import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { ToastItem } from '~/types/shop'
import { playCartChime } from '~/utils/sound'

interface ToastActionsValue {
  pushToast: (payload: Omit<ToastItem, 'id'>) => void
  showToast: (message: string, title?: string, type?: ToastItem['type']) => void
  dismissToast: (id: number) => void
}

const ToastStateContext = createContext<ToastItem[] | null>(null)
const ToastActionsContext = createContext<ToastActionsValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map())
  const nextIdRef = useRef(1)

  const dismissToast = useCallback((id: number) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const pushToast = useCallback((payload: Omit<ToastItem, 'id'>) => {
    playCartChime(payload.sound ?? payload.type)
    const id = nextIdRef.current
    nextIdRef.current += 1

    // Evict oldest active timers beyond the 4-toast stack cap so no orphaned timeouts remain
    while (timersRef.current.size >= 4) {
      const oldestId = timersRef.current.keys().next().value
      if (oldestId === undefined) break
      const oldestTimer = timersRef.current.get(oldestId)
      if (oldestTimer) clearTimeout(oldestTimer)
      timersRef.current.delete(oldestId)
    }

    setToasts((prev) => [{ ...payload, id }, ...prev].slice(0, 4))
    const timer = setTimeout(() => {
      timersRef.current.delete(id)
      setToasts((prev) => prev.filter((item) => item.id !== id))
    }, 3200)
    timersRef.current.set(id, timer)
  }, [])

  const showToast = useCallback(
    (message: string, title = 'Պատրաստ է', type?: ToastItem['type']) => {
      const resolvedType: ToastItem['type'] =
        type ?? (title === 'Սխալ' ? 'error' : 'success')
      pushToast({ title, subtitle: message, type: resolvedType })
    },
    [pushToast],
  )

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((timer) => clearTimeout(timer))
      timers.clear()
    }
  }, [])

  const actions = useMemo<ToastActionsValue>(
    () => ({ pushToast, showToast, dismissToast }),
    [pushToast, showToast, dismissToast],
  )

  return (
    <ToastActionsContext.Provider value={actions}>
      <ToastStateContext.Provider value={toasts}>{children}</ToastStateContext.Provider>
    </ToastActionsContext.Provider>
  )
}

export function useToastActions() {
  const ctx = useContext(ToastActionsContext)
  if (!ctx) throw new Error('useToastActions must be used inside ToastProvider')
  return ctx
}

export function useToast() {
  const toasts = useContext(ToastStateContext)
  const actions = useToastActions()
  if (toasts === null) throw new Error('useToast must be used inside ToastProvider')
  return { toasts, ...actions }
}
