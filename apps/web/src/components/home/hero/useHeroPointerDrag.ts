import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
  type PointerEvent,
  type RefObject,
} from 'react'

interface DragState {
  active: boolean
  pointerId: number | null
  startX: number
  startY: number
  lastX: number
  lastTime: number
  velocityX: number
  currentDx: number
  axis: 'x' | 'y' | null
  rafId: number | null
}

interface UseHeroPointerDragParams {
  canLoop: boolean
  count: number
  viewportRef: RefObject<HTMLElement | null>
  trackIndexRef: MutableRefObject<number>
  normalizeCloneIfNeeded: () => number
  setIsAnimating: (animating: boolean) => void
  commitTrackIndex: (next: number, animate: boolean) => void
}

export function useHeroPointerDrag({
  canLoop,
  count,
  viewportRef,
  trackIndexRef,
  normalizeCloneIfNeeded,
  setIsAnimating,
  commitTrackIndex,
}: UseHeroPointerDragParams) {
  const [dragOffset, setDragOffset] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const prevCountRef = useRef(count)

  const dragRef = useRef<DragState>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
    currentDx: 0,
    axis: null,
    rafId: null,
  })

  useEffect(() => {
    if (prevCountRef.current === count) return
    prevCountRef.current = count
    setIsDragging(false)
    setDragOffset(0)
  }, [count])

  useEffect(() => {
    return () => {
      if (dragRef.current.rafId !== null) {
        cancelAnimationFrame(dragRef.current.rafId)
      }
    }
  }, [])

  const resetDrag = useCallback(() => {
    setDragOffset(0)
    setIsDragging(false)
  }, [])

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (!canLoop) return
      if (e.pointerType === 'mouse' && e.button !== 0) return
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select, button, label, [data-no-drag]')) {
        return
      }

      if (dragRef.current.rafId !== null) {
        cancelAnimationFrame(dragRef.current.rafId)
      }

      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastTime: performance.now(),
        velocityX: 0,
        currentDx: 0,
        axis: null,
        rafId: null,
      }
    },
    [canLoop],
  )

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      const state = dragRef.current
      if (!state.active || e.pointerId !== state.pointerId) return

      const dx = e.clientX - state.startX
      const dy = e.clientY - state.startY

      if (state.axis === null) {
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return
        if (Math.abs(dy) > Math.abs(dx)) {
          state.axis = 'y'
          state.active = false
          return
        }
        state.axis = 'x'
        normalizeCloneIfNeeded()
        try {
          viewportRef.current?.setPointerCapture(e.pointerId)
        } catch {
          // Synthetic or unsupported pointers may reject capture
        }
        setIsDragging(true)
        setIsAnimating(false)
      }

      if (state.axis === 'x') {
        const now = performance.now()
        const dt = Math.max(1, now - state.lastTime)
        const instV = (e.clientX - state.lastX) / dt
        state.velocityX = state.velocityX * 0.35 + instV * 0.65
        state.lastX = e.clientX
        state.lastTime = now

        const maxDrag = Math.max(120, (viewportRef.current?.clientWidth || 800) * 0.92)
        state.currentDx = Math.max(-maxDrag, Math.min(maxDrag, dx))

        if (state.rafId === null) {
          state.rafId = requestAnimationFrame(() => {
            dragRef.current.rafId = null
            setDragOffset(dragRef.current.currentDx)
          })
        }
      }
    },
    [viewportRef, normalizeCloneIfNeeded, setIsAnimating],
  )

  const finishPointerDrag = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      const state = dragRef.current
      if (!state.active || (state.pointerId !== null && e.pointerId !== state.pointerId)) {
        return
      }

      if (state.rafId !== null) {
        cancelAnimationFrame(state.rafId)
        state.rafId = null
      }

      try {
        if (viewportRef.current?.hasPointerCapture(e.pointerId)) {
          viewportRef.current.releasePointerCapture(e.pointerId)
        }
      } catch {
        // Ignore release errors when pointer was already lost
      }

      const wasHorizontal = state.axis === 'x'
      const { currentDx, velocityX } = state
      state.active = false
      state.pointerId = null
      state.axis = null

      if (!wasHorizontal) return

      const width = viewportRef.current?.clientWidth || 800
      const distThreshold = Math.min(110, width * 0.14)
      let delta: -1 | 0 | 1 = 0
      if (currentDx < -distThreshold || (velocityX < -0.3 && currentDx < -24)) {
        delta = 1
      } else if (currentDx > distThreshold || (velocityX > 0.3 && currentDx > 24)) {
        delta = -1
      }

      const target = Math.max(0, Math.min(count + 1, trackIndexRef.current + delta))
      setIsDragging(false)
      setDragOffset(0)
      commitTrackIndex(target, true)
    },
    [count, viewportRef, trackIndexRef, commitTrackIndex],
  )

  return {
    dragOffset,
    isDragging,
    dragRef,
    resetDrag,
    handlePointerDown,
    handlePointerMove,
    finishPointerDrag,
  }
}
