import { X, ZoomIn, ZoomOut } from 'lucide-react'

interface ZoomToolbarProps {
  name: string
  activeIndex: number
  totalCount: number
  displayScale: number
  onZoomStep: (dir: 1 | -1) => void
  onClose: () => void
}

export function ZoomToolbar({
  name,
  activeIndex,
  totalCount,
  displayScale,
  onZoomStep,
  onClose,
}: ZoomToolbarProps) {
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="mb-3 flex w-[min(100%,64dvh)] items-center justify-between gap-2 text-white sm:w-[min(100%,93dvh,880px)]"
    >
      <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-white/90">
        <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold tabular-nums text-white">
          {activeIndex + 1} / {totalCount}
        </span>
        <span className="hidden truncate text-white/80 sm:inline">{name}</span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <div className="hidden items-center gap-1.5 sm:flex sm:gap-2">
          <button
            type="button"
            onClick={() => onZoomStep(-1)}
            aria-label="Փոքրացնել"
            className="rounded-[8px] bg-white/15 p-2 transition-colors hover:bg-white/25"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-10 text-center text-xs font-bold tabular-nums">
            {displayScale}x
          </span>
          <button
            type="button"
            onClick={() => onZoomStep(1)}
            aria-label="Մեծացնել"
            className="rounded-[8px] bg-white/15 p-2 transition-colors hover:bg-white/25"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Փակել"
          className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-white/15 text-white transition-colors hover:bg-rose-500/80 sm:ml-2"
        >
          <X className="h-5 w-5 sm:h-4 sm:w-4" />
        </button>
      </div>
    </div>
  )
}
