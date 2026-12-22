import { useEffect, useRef, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { AlertCircle, Check, Heart, Info, Pencil, ShoppingBag, Trash2, X } from 'lucide-react'
import { useToast } from '~/context/ToastContext'
import type { ToastItem } from '~/types/shop'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

function ToastIcon({ type }: { type: ToastItem['type'] }) {
  if (type === 'wish') {
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-500/15 text-rose-600">
        <Heart className="h-3.5 w-3.5 fill-rose-500" />
      </span>
    )
  }
  if (type === 'cart') {
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#10B468]/15 text-[#0E9F5A]">
        <ShoppingBag className="h-3.5 w-3.5" />
      </span>
    )
  }
  if (type === 'error') {
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EF4444] text-white shadow-[0_4px_12px_-2px_rgba(239,68,68,0.45)]">
        <AlertCircle className="h-3.5 w-3.5" />
      </span>
    )
  }
  if (type === 'delete') {
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EF4444] text-white shadow-[0_4px_12px_-2px_rgba(239,68,68,0.45)]">
        <Trash2 className="h-3.5 w-3.5" />
      </span>
    )
  }
  if (type === 'update') {
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F59E0B] text-white shadow-[0_4px_12px_-2px_rgba(245,158,11,0.45)]">
        <Pencil className="h-3.5 w-3.5" />
      </span>
    )
  }
  if (type === 'info') {
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#3B82F6] text-white shadow-[0_4px_12px_-2px_rgba(59,130,246,0.45)]">
        <Info className="h-3.5 w-3.5" />
      </span>
    )
  }
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#10B468] text-white shadow-[0_4px_12px_-2px_rgba(16,180,104,0.45)]">
      <Check className="h-3.5 w-3.5 stroke-[2.75]" />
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
      className={`pointer-events-none fixed z-[120] ${positionClass}`}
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
        const isRed = item.type === 'error' || item.type === 'delete'
        const isUpdate = item.type === 'update'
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
              } flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 backdrop-blur-xl shadow-[0_14px_36px_-10px_rgba(15,23,42,0.16)] ${
                isRed
                  ? 'bg-[#FEF2F2]/78 text-[#991B1B]'
                  : isUpdate
                    ? 'bg-[#FFFBEB]/80 text-[#92400E]'
                    : isInfo
                      ? 'bg-[#EFF6FF]/80 text-[#1E40AF]'
                      : 'bg-[#ECFDF5]/80 text-[#065F46]'
              }`}
            >
              {item.image ? (
                <img
                  src={optimizeImageUrl(item.image, IMAGE_WIDTHS.thumb)}
                  alt=""
                  width={36}
                  height={36}
                  decoding="async"
                  className="h-9 w-9 shrink-0 rounded-xl border border-[#ECECEC] object-cover"
                />
              ) : (
                <ToastIcon type={item.type} />
              )}

              <div className="min-w-0 flex-1">
                <p
                  className={`truncate text-xs font-extrabold leading-tight ${
                    isRed
                      ? 'text-[#991B1B]'
                      : isUpdate
                        ? 'text-[#92400E]'
                        : isInfo
                          ? 'text-[#1E40AF]'
                          : 'text-[#065F46]'
                  }`}
                >
                  {item.title}
                </p>
                {item.subtitle && item.subtitle !== item.title && (
                  <p
                    className={`mt-0.5 line-clamp-2 text-[11px] font-medium leading-snug ${
                      isRed
                        ? 'text-[#B91C1C]'
                        : isUpdate
                          ? 'text-[#B45309]'
                          : isInfo
                            ? 'text-[#1D4ED8]'
                            : 'text-[#047857]'
                    }`}
                  >
                    {item.subtitle}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Փակել ծանուցումը"
                className="shrink-0 rounded-full p-1 text-current/45 transition-colors hover:bg-black/5 hover:text-current"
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
