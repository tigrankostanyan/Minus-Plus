import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type TouchEvent,
} from 'react'
import { Trash2 } from 'lucide-react'

const ACTION_WIDTH = 84
const OPEN_THRESHOLD = 36
const FULL_SWIPE_THRESHOLD = 140
const MAX_DRAG = 156

interface SwipeToDeleteRowProps {
  onDelete: () => void
  deleteLabel?: string
  isOpen?: boolean
  onOpenChange?: (open: boolean) => void
  disabled?: boolean
  className?: string
  children: ReactNode
}

/** Mobile touch swipe-left-to-delete wrapper revealing a rounded red trash pill. */
export function SwipeToDeleteRow({
  onDelete,
  deleteLabel = 'Հեռացնել',
  isOpen,
  onOpenChange,
  disabled = false,
  className = '',
  children,
}: SwipeToDeleteRowProps) {
  const [offset, setOffset] = useState(0)
  const [isDragging, setIsDragging] = useState(false)

  const contentRef = useRef<HTMLDivElement>(null)
  const deleteBtnRef = useRef<HTMLButtonElement>(null)
  const startXRef = useRef(0)
  const startYRef = useRef(0)
  const startTimeRef = useRef(0)
  const startOffsetRef = useRef(0)
  const offsetRef = useRef(0)
  const axisLockRef = useRef<'x' | 'y' | null>(null)
  const didDragRef = useRef(false)

  const effectiveOpen = (isOpen ?? false) || offset <= -OPEN_THRESHOLD

  const commitOffset = useCallback((next: number) => {
    offsetRef.current = next
    setOffset(next)
  }, [])

  useEffect(() => {
    if (isOpen === false && !isDragging && offsetRef.current !== 0) {
      commitOffset(0)
    }
  }, [isOpen, isDragging, commitOffset])

  const isDesktopViewport = () =>
    typeof window !== 'undefined' && window.innerWidth >= 640

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (disabled || isDesktopViewport() || e.touches.length !== 1) return
    const touch = e.touches[0]
    startXRef.current = touch.clientX
    startYRef.current = touch.clientY
    startTimeRef.current = Date.now()
    startOffsetRef.current = offsetRef.current
    axisLockRef.current = null
    didDragRef.current = false
  }

  const applyDragTransform = (next: number) => {
    offsetRef.current = next
    if (contentRef.current) {
      contentRef.current.style.transform = next === 0 ? '' : `translate3d(${next}px, 0, 0)`
    }
    if (deleteBtnRef.current) {
      const progress = Math.min(1, Math.abs(next) / ACTION_WIDTH)
      deleteBtnRef.current.style.opacity = String(progress)
      deleteBtnRef.current.style.transform = `scale(${0.86 + progress * 0.14})`
    }
  }

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    if (disabled || isDesktopViewport() || e.touches.length !== 1) return
    const touch = e.touches[0]
    const dx = touch.clientX - startXRef.current
    const dy = touch.clientY - startYRef.current

    if (axisLockRef.current === null) {
      if (Math.abs(dx) <= 8 && Math.abs(dy) <= 8) return
      axisLockRef.current = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    }

    if (axisLockRef.current !== 'x') return

    if (!didDragRef.current) {
      didDragRef.current = true
      setIsDragging(true)
    }

    const raw = startOffsetRef.current + dx
    let next: number
    if (raw > 0) {
      next = 0
    } else if (raw < -ACTION_WIDTH) {
      next = Math.max(
        -MAX_DRAG,
        -ACTION_WIDTH - (Math.abs(raw) - ACTION_WIDTH) * 0.35,
      )
    } else {
      next = raw
    }

    applyDragTransform(next)
  }

  const finishTouch = (clientX: number | null) => {
    setIsDragging(false)
    if (axisLockRef.current !== 'x') {
      axisLockRef.current = null
      return
    }
    axisLockRef.current = null

    const currentOffset = offsetRef.current
    const dx = clientX !== null ? clientX - startXRef.current : currentOffset - startOffsetRef.current
    const vx = dx / Math.max(1, Date.now() - startTimeRef.current)

    if (currentOffset <= -FULL_SWIPE_THRESHOLD) {
      commitOffset(0)
      onOpenChange?.(false)
      onDelete()
      return
    }

    if (currentOffset <= -OPEN_THRESHOLD || (vx < -0.45 && dx < -20)) {
      commitOffset(-ACTION_WIDTH)
      onOpenChange?.(true)
    } else {
      commitOffset(0)
      onOpenChange?.(false)
    }
  }

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (disabled || isDesktopViewport()) return
    const touch = e.changedTouches[0]
    finishTouch(touch ? touch.clientX : null)
  }

  const handleTouchCancel = () => {
    if (disabled || isDesktopViewport()) return
    finishTouch(null)
  }

  const handleDeleteClick = () => {
    commitOffset(0)
    onOpenChange?.(false)
    onDelete()
  }

  const handleClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (didDragRef.current) {
      didDragRef.current = false
      e.preventDefault()
      e.stopPropagation()
      return
    }
    if (offsetRef.current < -10) {
      e.preventDefault()
      e.stopPropagation()
      commitOffset(0)
      onOpenChange?.(false)
    }
  }

  const revealProgress = Math.min(1, Math.abs(offset) / ACTION_WIDTH)

  return (
    <div className={`relative overflow-hidden rounded-2xl ${className}`}>
      <div
        aria-hidden={!effectiveOpen}
        className="absolute inset-y-0 right-0 flex w-[76px] items-center justify-center pl-1.5 sm:hidden"
      >
        <button
          ref={deleteBtnRef}
          type="button"
          onClick={handleDeleteClick}
          aria-label={deleteLabel}
          tabIndex={effectiveOpen ? 0 : -1}
          style={{
            opacity: revealProgress,
            transform: `scale(${0.86 + revealProgress * 0.14})`,
          }}
          className="flex h-full w-full items-center justify-center rounded-2xl bg-[#E53955] text-white shadow-xs transition-transform active:scale-95"
        >
          <Trash2 className="h-5 w-5" />
        </button>
      </div>

      <div
        ref={contentRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        onClickCapture={handleClickCapture}
        style={{
          transform: offset === 0 ? undefined : `translate3d(${offset}px, 0, 0)`,
          transition: isDragging
            ? 'none'
            : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className={`relative z-10 touch-pan-y ${isDragging ? 'will-change-transform' : ''}`}
      >
        {children}
      </div>
    </div>
  )
}
