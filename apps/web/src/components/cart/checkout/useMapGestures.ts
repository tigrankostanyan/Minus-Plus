import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  type SetStateAction,
} from 'react'
import {
  MAX_ZOOM,
  MIN_ZOOM,
  latToWorldY,
  lngToWorldX,
  worldXToLng,
  worldYToLat,
} from './mapProjection'

interface UseMapGesturesParams {
  containerRef: RefObject<HTMLDivElement | null>
  zoom: number
  setZoom: Dispatch<SetStateAction<number>>
  viewCenter: { lat: number; lng: number }
  setViewCenter: Dispatch<SetStateAction<{ lat: number; lng: number }>>
  size: { width: number; height: number }
  onPick: (lat: number, lng: number) => void
}

function getPointerDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function useMapGestures({
  containerRef,
  zoom,
  setZoom,
  viewCenter,
  setViewCenter,
  size,
  onPick,
}: UseMapGesturesParams) {
  const [dragging, setDragging] = useState(false)

  const zoomRef = useRef(zoom)
  const viewCenterRef = useRef(viewCenter)
  const sizeRef = useRef(size)
  const onPickRef = useRef(onPick)

  zoomRef.current = zoom
  viewCenterRef.current = viewCenter
  sizeRef.current = size
  onPickRef.current = onPick

  const dragRef = useRef<{
    pointerId: number
    startClientX: number
    startClientY: number
    startWorldX: number
    startWorldY: number
    startZoom: number
    moved: boolean
  } | null>(null)

  const activePointersRef = useRef(new Map<number, { x: number; y: number }>())
  const pinchBaselineRef = useRef<number | null>(null)
  const pinchActiveRef = useRef(false)
  const wheelAccumRef = useRef(0)
  const lastWheelAtRef = useRef(0)
  const lastWheelZoomAtRef = useRef(0)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()

      let deltaY = e.deltaY
      if (e.deltaMode === 1) deltaY *= 16
      else if (e.deltaMode === 2) deltaY *= 100
      if (deltaY === 0) return

      const now = performance.now()
      const prevAccum = wheelAccumRef.current
      if (now - lastWheelAtRef.current > 250 || (prevAccum !== 0 && Math.sign(prevAccum) !== Math.sign(deltaY))) {
        wheelAccumRef.current = 0
      }
      lastWheelAtRef.current = now
      wheelAccumRef.current += deltaY

      const threshold = e.ctrlKey ? 12 : 40
      if (Math.abs(wheelAccumRef.current) < threshold) return
      if (now - lastWheelZoomAtRef.current < 100) return

      const step = wheelAccumRef.current < 0 ? 1 : -1
      wheelAccumRef.current = 0
      lastWheelZoomAtRef.current = now
      if (dragRef.current) {
        dragRef.current = null
        setDragging(false)
      }
      setZoom((z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z + step)))
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', handleWheel)
    }
  }, [containerRef, setZoom])

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    if (e.pointerType === 'mouse' && e.button !== 0) return

    e.currentTarget.setPointerCapture(e.pointerId)
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (activePointersRef.current.size === 2) {
      dragRef.current = null
      setDragging(false)
      pinchActiveRef.current = true
      const [p1, p2] = Array.from(activePointersRef.current.values())
      pinchBaselineRef.current = getPointerDistance(p1, p2)
      return
    }

    if (activePointersRef.current.size > 2 || pinchActiveRef.current) return

    const curZoom = zoomRef.current
    const curCenter = viewCenterRef.current
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startWorldX: lngToWorldX(curCenter.lng, curZoom),
      startWorldY: latToWorldY(curCenter.lat, curZoom),
      startZoom: curZoom,
      moved: false,
    }
    setDragging(true)
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }

    if (pinchActiveRef.current && activePointersRef.current.size === 2) {
      const [p1, p2] = Array.from(activePointersRef.current.values())
      const dist = getPointerDistance(p1, p2)
      const baseline = pinchBaselineRef.current
      if (baseline && baseline > 0) {
        const ratio = dist / baseline
        if (ratio >= 1.28) {
          pinchBaselineRef.current = dist
          setZoom((z) => Math.min(MAX_ZOOM, z + 1))
        } else if (ratio <= 0.78) {
          pinchBaselineRef.current = dist
          setZoom((z) => Math.max(MIN_ZOOM, z - 1))
        }
      }
      return
    }

    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    const dx = e.clientX - drag.startClientX
    const dy = e.clientY - drag.startClientY
    if (Math.hypot(dx, dy) > 4) drag.moved = true
    if (!drag.moved) return
    const nextLat = Number(worldYToLat(drag.startWorldY - dy, drag.startZoom).toFixed(6))
    const nextLng = Number(worldXToLng(drag.startWorldX - dx, drag.startZoom).toFixed(6))
    setViewCenter({ lat: nextLat, lng: nextLng })
  }

  const finishPointer = (e: PointerEvent<HTMLDivElement>, cancelled = false) => {
    activePointersRef.current.delete(e.pointerId)
    if (pinchActiveRef.current) {
      dragRef.current = null
      setDragging(false)
      if (activePointersRef.current.size < 2) {
        pinchBaselineRef.current = null
      }
      if (activePointersRef.current.size === 0) {
        pinchActiveRef.current = false
      }
      return
    }

    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    dragRef.current = null
    setDragging(false)
    if (cancelled) return

    const curZoom = zoomRef.current
    if (!drag.moved) {
      if (curZoom !== drag.startZoom) return
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return
      const curCenter = viewCenterRef.current
      const curSize = sizeRef.current
      const topLeftX = lngToWorldX(curCenter.lng, curZoom) - curSize.width / 2
      const topLeftY = latToWorldY(curCenter.lat, curZoom) - curSize.height / 2
      const nextLat = Number(worldYToLat(topLeftY + (e.clientY - rect.top), curZoom).toFixed(6))
      const nextLng = Number(worldXToLng(topLeftX + (e.clientX - rect.left), curZoom).toFixed(6))
      setViewCenter({ lat: nextLat, lng: nextLng })
      onPickRef.current(nextLat, nextLng)
      return
    }

    const dx = e.clientX - drag.startClientX
    const dy = e.clientY - drag.startClientY
    const nextLat = Number(worldYToLat(drag.startWorldY - dy, drag.startZoom).toFixed(6))
    const nextLng = Number(worldXToLng(drag.startWorldX - dx, drag.startZoom).toFixed(6))
    setViewCenter({ lat: nextLat, lng: nextLng })
    onPickRef.current(nextLat, nextLng)
  }

  const handleDoubleClick = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    e.preventDefault()
    setZoom((z) => Math.min(MAX_ZOOM, z + 1))
  }

  return {
    dragging,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp: (e: PointerEvent<HTMLDivElement>) => finishPointer(e, false),
    handlePointerCancel: (e: PointerEvent<HTMLDivElement>) => finishPointer(e, true),
    handleDoubleClick,
  }
}
