import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Loader2, LocateFixed, MapPin, Minus, Plus } from 'lucide-react'

const TILE_SIZE = 256
const MIN_ZOOM = 11
const MAX_ZOOM = 18

export const DEFAULT_MAP_CENTER = { lat: 40.6175, lng: 43.965 }

function lngToWorldX(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * TILE_SIZE * Math.pow(2, zoom)
}

function latToWorldY(lat: number, zoom: number): number {
  const clamped = Math.max(-85, Math.min(85, lat))
  const sin = Math.sin((clamped * Math.PI) / 180)
  const y = 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)
  return y * TILE_SIZE * Math.pow(2, zoom)
}

function worldXToLng(x: number, zoom: number): number {
  return (x / (TILE_SIZE * Math.pow(2, zoom))) * 360 - 180
}

function worldYToLat(y: number, zoom: number): number {
  const n = Math.PI - (2 * Math.PI * y) / (TILE_SIZE * Math.pow(2, zoom))
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
}

interface InteractiveMapPickerProps {
  lat: number
  lng: number
  locating?: boolean
  isDraft?: boolean
  onPick: (lat: number, lng: number) => void
  onDetectGps?: () => void
}

export function InteractiveMapPicker({
  lat,
  lng,
  locating = false,
  isDraft = false,
  onPick,
  onDetectGps,
}: InteractiveMapPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 380, height: 180 })
  const [zoom, setZoom] = useState(16)
  const [viewCenter, setViewCenter] = useState({ lat, lng })
  const [dragging, setDragging] = useState(false)

  const dragRef = useRef<{
    pointerId: number
    startClientX: number
    startClientY: number
    startWorldX: number
    startWorldY: number
    moved: boolean
  } | null>(null)

  useEffect(() => {
    setViewCenter({ lat, lng })
  }, [lat, lng])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height })
      }
    }
    update()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const centerWorldX = lngToWorldX(viewCenter.lng, zoom)
  const centerWorldY = latToWorldY(viewCenter.lat, zoom)
  const topLeftX = centerWorldX - size.width / 2
  const topLeftY = centerWorldY - size.height / 2

  const maxTile = Math.pow(2, zoom)
  const minTileX = Math.floor(topLeftX / TILE_SIZE)
  const maxTileX = Math.floor((topLeftX + size.width) / TILE_SIZE)
  const minTileY = Math.max(0, Math.floor(topLeftY / TILE_SIZE))
  const maxTileY = Math.min(maxTile - 1, Math.floor((topLeftY + size.height) / TILE_SIZE))

  const tiles: Array<{ key: string; url: string; left: number; top: number }> = []
  for (let ty = minTileY; ty <= maxTileY; ty++) {
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      const wrappedX = ((tx % maxTile) + maxTile) % maxTile
      tiles.push({
        key: `${zoom}-${tx}-${ty}`,
        url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
        left: Math.round(tx * TILE_SIZE - topLeftX),
        top: Math.round(ty * TILE_SIZE - topLeftY),
      })
    }
  }

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startWorldX: centerWorldX,
      startWorldY: centerWorldY,
      moved: false,
    }
    setDragging(true)
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    const dx = e.clientX - drag.startClientX
    const dy = e.clientY - drag.startClientY
    if (Math.hypot(dx, dy) > 4) {
      drag.moved = true
    }
    if (!drag.moved) return
    const nextLat = Number(worldYToLat(drag.startWorldY - dy, zoom).toFixed(6))
    const nextLng = Number(worldXToLng(drag.startWorldX - dx, zoom).toFixed(6))
    setViewCenter({ lat: nextLat, lng: nextLng })
  }

  const finishPointer = (e: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    dragRef.current = null
    setDragging(false)
    if (cancelled) return

    if (!drag.moved) {
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return
      const localX = e.clientX - rect.left
      const localY = e.clientY - rect.top
      const nextLat = Number(worldYToLat(topLeftY + localY, zoom).toFixed(6))
      const nextLng = Number(worldXToLng(topLeftX + localX, zoom).toFixed(6))
      setViewCenter({ lat: nextLat, lng: nextLng })
      onPick(nextLat, nextLng)
      return
    }

    const dx = e.clientX - drag.startClientX
    const dy = e.clientY - drag.startClientY
    const nextLat = Number(worldYToLat(drag.startWorldY - dy, zoom).toFixed(6))
    const nextLng = Number(worldXToLng(drag.startWorldX - dx, zoom).toFixed(6))
    setViewCenter({ lat: nextLat, lng: nextLng })
    onPick(nextLat, nextLng)
  }

  return (
    <div
      ref={containerRef}
      data-modal-allow-touch="true"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointer(e, false)}
      onPointerCancel={(e) => finishPointer(e, true)}
      className={`relative h-[160px] w-full select-none overflow-hidden rounded-[8px] border border-[#BCE3C9] bg-[#E8EFEA] touch-none sm:h-[200px] ${
        dragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
      role="application"
      aria-label="Առաքման կետի ընտրություն քարտեզի վրա"
    >
      {/* Slippy map tiles */}
      <div className="pointer-events-none absolute inset-0">
        {tiles.map((tile) => (
          <img
            key={tile.key}
            src={tile.url}
            alt=""
            width={TILE_SIZE}
            height={TILE_SIZE}
            draggable={false}
            className="absolute max-w-none"
            style={{
              left: `${tile.left}px`,
              top: `${tile.top}px`,
              width: `${TILE_SIZE}px`,
              height: `${TILE_SIZE}px`,
            }}
          />
        ))}
      </div>

      {/* Top instruction hint */}
      <div className="pointer-events-none absolute left-2 top-2 z-10 rounded-[6px] bg-white/92 px-2 py-1 text-[10px] font-semibold text-[#334155] shadow-xs backdrop-blur-xs">
        Տեղաշարժեք կամ սեղմեք քարտեզին
      </div>

      {/* Center delivery pin */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-full">
        <div
          className={`flex flex-col items-center transition-transform duration-150 ${
            dragging ? '-translate-y-1.5 scale-105' : ''
          }`}
        >
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-white shadow-[0_6px_14px_rgba(14,159,90,0.45)] ${
              isDraft ? 'bg-amber-500' : 'bg-[#10B468]'
            }`}
          >
            <MapPin className="h-4 w-4 fill-white/20" />
          </div>
          <div className={`h-2 w-0.5 ${isDraft ? 'bg-amber-600' : 'bg-[#0E9F5A]'}`} />
        </div>
        <div
          className={`mx-auto h-1.5 rounded-full bg-black/25 blur-[1px] transition-all duration-150 ${
            dragging ? 'w-4 opacity-50' : 'w-2.5 opacity-80'
          }`}
        />
      </div>

      {/* Right zoom & GPS controls */}
      <div className="absolute right-2 top-2 z-10 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}
          disabled={zoom >= MAX_ZOOM}
          aria-label="Մոտեցնել քարտեզը"
          className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-white/95 text-[#1A2433] shadow-xs transition-colors hover:bg-[#F3FDF8] hover:text-[#0E9F5A] disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))}
          disabled={zoom <= MIN_ZOOM}
          aria-label="Հեռացնել քարտեզը"
          className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-white/95 text-[#1A2433] shadow-xs transition-colors hover:bg-[#F3FDF8] hover:text-[#0E9F5A] disabled:opacity-40"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        {onDetectGps && (
          <button
            type="button"
            onClick={onDetectGps}
            disabled={locating}
            aria-label="Իմ գտնվելու վայրը"
            title="Իմ գտնվելու վայրը"
            className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-white/95 text-[#0E9F5A] shadow-xs transition-colors hover:bg-[#DEF9EC] disabled:opacity-50"
          >
            {locating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Minimal attribution */}
      <span className="pointer-events-none absolute bottom-1 right-1.5 z-10 rounded bg-white/75 px-1.5 py-0.5 text-[9px] font-medium text-[#64748B]">
        © OpenStreetMap
      </span>
    </div>
  )
}
