import { useState } from 'react'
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
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#DEF9EC] text-[#18754B]">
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
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#DEF9EC] text-[#18754B]">
      <Check className="h-4 w-4 stroke-[2.5]" />
    </span>
  )
}

export function ToastNotification() {
  const { toasts, dismissToast } = useToast()
  const [hovered, setHovered] = useState(false)
  const pathname = useRouterState({
    select: (s) => s.location.pathname,
  })
  const isAdmin = pathname.startsWith('/admin')
  const isProductPage = pathname.startsWith('/product/')

  if (toasts.length === 0) return null

  const expandedHeight = toasts.length * 78
  const collapsedHeight = 72 + Math.min(toasts.length - 1, 2) * 10

  const positionClass = isAdmin
    ? 'bottom-4 right-4 w-[calc(100vw-2rem)] max-w-sm sm:bottom-5 sm:right-5'
    : isProductPage
      ? 'inset-x-3 bottom-[calc(8.75rem+env(safe-area-inset-bottom))] min-[576px]:inset-x-auto min-[576px]:bottom-5 min-[576px]:right-4 min-[576px]:w-80 sm:right-5'
      : 'inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] min-[576px]:inset-x-auto min-[576px]:bottom-5 min-[576px]:right-4 min-[576px]:w-80 sm:right-5'

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`pointer-events-none fixed z-[70] ${positionClass}`}
      style={{
        height: `${hovered ? expandedHeight : collapsedHeight}px`,
      }}
    >
      {toasts.map((item, index) => {
        const translateY = hovered ? -(index * 78) : -(index * 10)
        const scale = hovered ? 1 : 1 - index * 0.045
        const opacity = hovered ? 1 : index > 2 ? 0 : 1 - index * 0.18
        const isError = item.type === 'error'
        const isInfo = item.type === 'info'

        return (
          <div
            key={item.id}
            style={{
              transform: `translateY(${translateY}px) scale(${scale})`,
              opacity,
              zIndex: 50 - index,
            }}
            className="pointer-events-auto absolute right-0 bottom-0 w-full transition-[transform,opacity] duration-300 ease-out"
          >
            <div
              className={`toast-enter flex w-full items-center gap-3 rounded-2xl border bg-white/[0.98] px-3.5 py-3 text-[#253D4E] ring-1 shadow-[0_14px_34px_-8px_rgba(37,61,78,0.18)] ${
                isError
                  ? 'border-rose-100 ring-rose-500/25'
                  : isInfo
                    ? 'border-sky-100 ring-sky-500/20'
                    : 'border-white/90 ring-[#3BB77E]/25'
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
                  className={`text-xs font-extrabold leading-tight ${
                    isError ? 'text-rose-700' : 'text-[#253D4E]'
                  }`}
                >
                  {item.title}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] font-medium leading-snug text-[#4B5862]">
                  {item.subtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Փակել ծանուցումը"
                className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-[#F3FBF7] hover:text-[#253D4E]"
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
