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

const TOAST_DURATION_MS = 3000
const TOAST_EXIT_MS = 280
const MAX_ACTIVE_TOASTS = 4

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map())
  const exitTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map())
  const nextIdRef = useRef(1)

  const dismissToast = useCallback((id: number) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
    if (exitTimersRef.current.has(id)) return

    setToasts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, leaving: true } : item)),
    )

    const exitTimer = setTimeout(() => {
      exitTimersRef.current.delete(id)
      setToasts((prev) => prev.filter((item) => item.id !== id))
    }, TOAST_EXIT_MS)
    exitTimersRef.current.set(id, exitTimer)
  }, [])

  const pushToast = useCallback(
    (payload: Omit<ToastItem, 'id'>) => {
      playCartChime(
        payload.sound ?? (payload.type === 'delete' ? 'remove' : payload.type),
      )
      const id = nextIdRef.current
      nextIdRef.current += 1

      // Smoothly dismiss oldest active toasts beyond the stack cap so no orphaned timeouts remain
      while (timersRef.current.size >= MAX_ACTIVE_TOASTS) {
        const oldestId = timersRef.current.keys().next().value
        if (oldestId === undefined) break
        dismissToast(oldestId)
      }

      setToasts((prev) => [{ ...payload, id, leaving: false }, ...prev])
      const timer = setTimeout(() => {
        timersRef.current.delete(id)
        dismissToast(id)
      }, TOAST_DURATION_MS)
      timersRef.current.set(id, timer)
    },
    [dismissToast],
  )

  const showToast = useCallback(
    (message: string, title?: string, type?: ToastItem['type']) => {
      const isError = type === 'error' || title === 'Սխալ'
      let resolvedType: ToastItem['type'] = type ?? (isError ? 'error' : 'success')
      let resolvedSound: ToastItem['sound'] = resolvedType === 'delete' ? 'remove' : resolvedType
      let resolvedTitle = title

      if (!isError && (resolvedType === 'success' || resolvedType === 'update' || resolvedType === 'delete')) {
        const lower = `${title ?? ''} ${message}`.toLowerCase()
        if (resolvedType === 'delete' || /(ջնջվ|հեռացվ|դադարեցվ|մաքրվ)/.test(lower)) {
          resolvedType = 'delete'
          resolvedSound = 'remove'
          resolvedTitle = title ?? 'Հաջողությամբ ջնջվեց'
        } else if (
          resolvedType === 'update' ||
          /(թարմացվ|պահպանվ|փոխվ|անջատվ|ակտիվացվ|միացվ)/.test(lower)
        ) {
          resolvedType = 'update'
          resolvedSound = 'update'
          resolvedTitle = title ?? 'Հաջողությամբ թարմացվեց'
        } else {
          resolvedType = 'success'
          resolvedSound = 'success'
          resolvedTitle = title ?? 'Պատրաստ է'
        }
      } else {
        resolvedTitle = title ?? (isError ? 'Սխալ' : 'Պատրաստ է')
      }

      const cleanSubtitle =
        message.trim() === resolvedTitle.trim() ? '' : message

      pushToast({
        title: resolvedTitle,
        subtitle: cleanSubtitle,
        type: resolvedType,
        sound: resolvedSound,
      })
    },
    [pushToast],
  )

  useEffect(() => {
    const timers = timersRef.current
    const exitTimers = exitTimersRef.current
    return () => {
      timers.forEach((timer) => clearTimeout(timer))
      timers.clear()
      exitTimers.forEach((timer) => clearTimeout(timer))
      exitTimers.clear()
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
