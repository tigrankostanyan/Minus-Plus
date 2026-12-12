import { useEffect, useRef, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { AlertCircle, Check, Heart, Info, ShoppingBag, X } from 'lucide-react'
import { useToast } from '~/context/ToastContext'
import type { ToastItem } from '~/types/shop'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

function ToastIcon({ type }: { type: ToastItem['type'] }) {
  if (type === 'wish') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
        <Heart className="h-4 w-4 fill-rose-500" />
      </span>
    )
  }
  if (type === 'cart') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#DEF9EC] text-[#0E9F5A]">
        <ShoppingBag className="h-4 w-4" />
      </span>
    )
  }
  if (type === 'error') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
        <AlertCircle className="h-4 w-4" />
      </span>
    )
  }
  if (type === 'info') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
        <Info className="h-4 w-4" />
      </span>
    )
  }
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#DEF9EC] text-[#0E9F5A]">
      <Check className="h-4 w-4 stroke-[2.5]" />
    </span>
  )
}

export function ToastNotification() {
  const { toasts, dismissToast } = useToast()
  const [dragState, setDragState] = useState<{ id: number; offsetY: number } | null>(null)
  const [isDesktop, setIsDesktop] = useState(false)
  const touchStartYRef = useRef<number | null>(null)
  const pathname = useRouterState({
    select: (s) => s.location.pathname,
  })
  const isAdmin = pathname.startsWith('/admin')

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 576px)')
    const sync = () => setIsDesktop(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  if (toasts.length === 0) return null

  const dockBottom = !isAdmin && isDesktop

  const positionClass = isAdmin
    ? 'top-4 right-4 w-[calc(100vw-2rem)] max-w-sm sm:top-5 sm:right-5'
    : 'inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] min-[576px]:inset-x-auto min-[576px]:top-auto min-[576px]:bottom-5 min-[576px]:right-5 min-[576px]:w-80'

  let activeCursor = 0

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed z-[70] ${positionClass}`}
    >
      {toasts.map((item) => {
        const isLeaving = Boolean(item.leaving)
        const visualIndex = isLeaving ? -1 : activeCursor
        if (!isLeaving) {
          activeCursor += 1
        }

        const isFront = !isLeaving && visualIndex === 0
        const dragOffset = dragState?.id === item.id ? dragState.offsetY : 0

        const translateY = dockBottom
          ? isLeaving
            ? 18
            : -Math.min(visualIndex, 3) * 8 + dragOffset
          : isLeaving
            ? -18
            : Math.min(visualIndex, 3) * 8 + dragOffset
        const scale = isLeaving
          ? 0.94
          : Math.max(0.86, 1 - visualIndex * 0.045)
        const opacity = isLeaving
          ? 0
          : visualIndex > 2
            ? 0
            : Math.max(0, 1 - visualIndex * 0.16)
        const zIndex = isLeaving ? 40 : 50 - visualIndex
        const isError = item.type === 'error'
        const isInfo = item.type === 'info'

        return (
          <div
            key={item.id}
            onTouchStart={
              isFront
                ? (e) => {
                    touchStartYRef.current = e.touches[0]?.clientY ?? null
                  }
                : undefined
            }
            onTouchMove={
              isFront
                ? (e) => {
                    if (touchStartYRef.current === null) return
                    const currentY = e.touches[0]?.clientY ?? touchStartYRef.current
                    const deltaY = currentY - touchStartYRef.current
                    if (deltaY < 0) {
                      setDragState({ id: item.id, offsetY: Math.max(deltaY, -48) })
                    }
                  }
                : undefined
            }
            onTouchEnd={
              isFront
                ? () => {
                    const shouldDismiss =
                      dragState?.id === item.id && dragState.offsetY <= -22
                    touchStartYRef.current = null
                    setDragState(null)
                    if (shouldDismiss) {
                      dismissToast(item.id)
                    }
                  }
                : undefined
            }
            onTouchCancel={
              isFront
                ? () => {
                    touchStartYRef.current = null
                    setDragState(null)
                  }
                : undefined
            }
            style={{
              transform: `translate3d(0, ${translateY}px, 0) scale(${scale})`,
              transformOrigin: dockBottom ? 'bottom center' : 'top center',
              opacity,
              zIndex,
            }}
            className={`absolute right-0 w-full will-change-transform ${
              isAdmin ? 'top-0' : 'top-0 min-[576px]:top-auto min-[576px]:bottom-0'
            } ${
              isFront ? 'pointer-events-auto' : 'pointer-events-none'
            } ${
              dragState?.id === item.id
                ? 'transition-none'
                : 'transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]'
            }`}
          >
            <div
              className={`${
                isAdmin ? 'toast-enter' : 'toast-enter toast-enter-desktop-bottom'
              } flex w-full items-center gap-2.5 rounded-2xl border bg-white/[0.97] px-3 py-2.5 text-[#253D4E] ring-1 backdrop-blur-md shadow-[0_12px_28px_-8px_rgba(37,61,78,0.18)] sm:gap-3 sm:px-3.5 sm:py-3 ${
                isError
                  ? 'border-rose-100 ring-rose-500/25'
                  : isInfo
                    ? 'border-sky-100 ring-sky-500/20'
                    : 'border-white/90 ring-[#1FD37F]/25'
              }`}
            >
              {item.image ? (
                <img
                  src={optimizeImageUrl(item.image, IMAGE_WIDTHS.thumb)}
                  alt={item.subtitle}
                  decoding="async"
                  className="h-9 w-9 shrink-0 rounded-xl border border-[#ECECEC] object-cover"
                />
              ) : (
                <ToastIcon type={item.type} />
              )}

              <div className="min-w-0 flex-1">
                <p
                  className={`truncate text-xs font-extrabold leading-tight ${
                    isError ? 'text-rose-700' : 'text-[#253D4E]'
                  }`}
                >
                  {item.title}
                </p>
                <p className="mt-0.5 truncate text-[11px] font-medium leading-snug text-[#4B5862]">
                  {item.subtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Փակել ծանուցումը"
                className="shrink-0 rounded-lg p-1 text-gray-400 transition-colors hover:bg-[#F3FBF7] hover:text-[#253D4E]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
