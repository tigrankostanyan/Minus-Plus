import { useRef, type PointerEvent } from 'react'

interface UseHorizontalSwipeOptions {
  enabled?: boolean
  threshold?: number
  dragThreshold?: number
  onSwipeLeft: () => void
  onSwipeRight: () => void
}

export function useHorizontalSwipe({
  enabled = true,
  threshold = 32,
  dragThreshold = 10,
  onSwipeLeft,
  onSwipeRight,
}: UseHorizontalSwipeOptions) {
  const startXRef = useRef<number | null>(null)
  const didDragRef = useRef(false)

  const onPointerDown = (e: PointerEvent) => {
    startXRef.current = e.clientX
    didDragRef.current = false
  }

  const onPointerMove = (e: PointerEvent) => {
    if (startXRef.current === null) return
    if (Math.abs(e.clientX - startXRef.current) > dragThreshold) {
      didDragRef.current = true
    }
  }

  const onPointerUp = (e: PointerEvent) => {
    if (startXRef.current === null) return
    const delta = e.clientX - startXRef.current
    startXRef.current = null
    if (!enabled || Math.abs(delta) <= threshold) return
    if (delta < 0) {
      onSwipeLeft()
    } else {
      onSwipeRight()
    }
  }

  const onPointerCancel = () => {
    startXRef.current = null
  }

  const consumeDidDrag = () => {
    const dragged = didDragRef.current
    didDragRef.current = false
    return dragged
  }

  return {
    swipeHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
    },
    consumeDidDrag,
  }
}
