import { useEffect, useRef, useState } from 'react'
import {
  Layers,
  Loader2,
  LocateFixed,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Store,
} from 'lucide-react'
import {
  DEFAULT_MAP_CENTER,
  MAX_ZOOM,
  MIN_ZOOM,
  TILE_SIZE,
  getMapTileUrl,
  latToWorldY,
  lngToWorldX,
  type MapLayer,
} from './mapProjection'
import { useMapGestures } from './useMapGestures'

export { DEFAULT_MAP_CENTER }

interface InteractiveMapPickerProps {
  lat: number
  lng: number
  storePoint?: { lat: number; lng: number }
  locating?: boolean
  isDraft?: boolean
  heightClassName?: string
  pinLabel?: string
  onPick: (lat: number, lng: number) => void
  onDetectGps?: () => void
}

export function InteractiveMapPicker({
  lat,
  lng,
  storePoint,
  locating = false,
  isDraft = false,
  heightClassName = 'h-[180px] sm:h-[210px]',
  pinLabel,
  onPick,
  onDetectGps,
}: InteractiveMapPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 380, height: 190 })
  const [zoom, setZoom] = useState(15)
  const [layer, setLayer] = useState<MapLayer>('standard')
  const [expanded, setExpanded] = useState(false)
  const [viewCenter, setViewCenter] = useState({ lat, lng })

  useEffect(() => {
    setViewCenter((prev) =>
      Math.abs(prev.lat - lat) < 1e-6 && Math.abs(prev.lng - lng) < 1e-6
        ? prev
        : { lat, lng },
    )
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
  }, [expanded])

  const gestures = useMapGestures({
    containerRef,
    zoom,
    setZoom,
    viewCenter,
    setViewCenter,
    size,
    onPick,
  })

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
        key: `${layer}-${zoom}-${tx}-${ty}`,
        url: getMapTileUrl(layer, zoom, wrappedX, ty),
        left: Math.round(tx * TILE_SIZE - topLeftX),
        top: Math.round(ty * TILE_SIZE - topLeftY),
      })
    }
  }

  let storePos: { left: number; top: number } | null = null
  if (storePoint && Number.isFinite(storePoint.lat) && Number.isFinite(storePoint.lng)) {
    const sx = lngToWorldX(storePoint.lng, zoom) - topLeftX
    const sy = latToWorldY(storePoint.lat, zoom) - topLeftY
    if (sx >= -16 && sx <= size.width + 16 && sy >= -16 && sy <= size.height + 16) {
      storePos = { left: Math.round(sx), top: Math.round(sy) }
    }
  }

  return (
    <div
      ref={containerRef}
      data-lenis-prevent
      data-modal-allow-touch="true"
      onPointerDown={gestures.handlePointerDown}
      onPointerMove={gestures.handlePointerMove}
      onPointerUp={gestures.handlePointerUp}
      onPointerCancel={gestures.handlePointerCancel}
      onDoubleClick={gestures.handleDoubleClick}
      style={{ overflow: 'hidden' }}
      className={`relative w-full select-none overflow-hidden rounded-[8px] border border-[#BCE3C9] bg-[#E8EFEA] touch-none transition-[height] duration-200 ${
        expanded ? 'h-[340px] sm:h-[400px]' : heightClassName
      } ${gestures.dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      role="application"
      aria-label="Առաքման կետի ընտրություն քարտեզի վրա"
    >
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

      {storePos && (
        <div
          className="pointer-events-none absolute z-[8] -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${storePos.left}px`, top: `${storePos.top}px` }}
          title="Plus-Minus խանութ"
        >
          <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#253D4E] text-white shadow-md">
            <Store className="h-3 w-3" />
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute left-2 top-2 z-10 max-w-[calc(100%-3.5rem)] rounded-[6px] bg-white/92 px-2 py-1 text-[10px] font-semibold text-[#334155] shadow-xs backdrop-blur-xs">
        {pinLabel || 'Տեղաշարժեք, սեղմեք կամ մոտեցրեք անիվով'}
      </div>

      <div
        className={`pointer-events-none absolute left-1/2 top-1/2 z-[9] -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/25 blur-[1px] transition-all duration-150 ${
          gestures.dragging ? 'h-2 w-4 opacity-50' : 'h-1.5 w-2.5 opacity-80'
        }`}
      />
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-full">
        <div
          className={`flex flex-col items-center transition-transform duration-150 ${
            gestures.dragging ? '-translate-y-1.5 scale-105' : ''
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
      </div>

      <div className="absolute right-1.5 top-1.5 z-10 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}
          disabled={zoom >= MAX_ZOOM}
          aria-label="Մոտեցնել քարտեզը"
          className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#E2E8F0] bg-white/95 text-[#1A2433] shadow-xs transition-colors hover:bg-[#F3FDF8] hover:text-[#0E9F5A] disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))}
          disabled={zoom <= MIN_ZOOM}
          aria-label="Հեռացնել քարտեզը"
          className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#E2E8F0] bg-white/95 text-[#1A2433] shadow-xs transition-colors hover:bg-[#F3FDF8] hover:text-[#0E9F5A] disabled:opacity-40"
        >
          <Minus className="h-4 w-4" />
        </button>
        {onDetectGps && (
          <button
            type="button"
            onClick={onDetectGps}
            disabled={locating}
            aria-label="Իմ գտնվելու վայրը"
            title="Իմ գտնվելու վայրը"
            className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#E2E8F0] bg-white/95 text-[#0E9F5A] shadow-xs transition-colors hover:bg-[#DEF9EC] disabled:opacity-50"
          >
            {locating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LocateFixed className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <div className="absolute bottom-1.5 left-1.5 z-10 flex items-center gap-1">
        <button
          type="button"
          onClick={() => setLayer((prev) => (prev === 'standard' ? 'satellite' : 'standard'))}
          aria-label={layer === 'standard' ? 'Արբանյակային տեսք' : 'Սովորական քարտեզ'}
          title={layer === 'standard' ? 'Արբանյակային տեսք' : 'Սովորական քարտեզ'}
          className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-[#E2E8F0] bg-white/95 px-2 text-[10px] font-bold text-[#1A2433] shadow-xs transition-colors hover:bg-[#F3FDF8] hover:text-[#0E9F5A]"
        >
          <Layers className="h-3 w-3 shrink-0" />
          <span>{layer === 'standard' ? 'Արբանյակ' : 'Քարտեզ'}</span>
        </button>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-label={expanded ? 'Փոքրացնել քարտեզը' : 'Մեծացնել քարտեզը'}
          title={expanded ? 'Փոքրացնել քարտեզը' : 'Մեծացնել քարտեզը'}
          className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-white/95 text-[#1A2433] shadow-xs transition-colors hover:bg-[#F3FDF8] hover:text-[#0E9F5A]"
        >
          {expanded ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
        </button>
      </div>

      <span className="pointer-events-none absolute bottom-1 right-1.5 z-10 rounded bg-white/75 px-1.5 py-0.5 text-[9px] font-medium text-[#64748B]">
        {layer === 'satellite' ? '© Esri' : '© OpenStreetMap'}
      </span>
    </div>
  )
}
