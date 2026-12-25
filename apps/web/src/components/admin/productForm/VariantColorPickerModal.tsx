import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react'
import { Pipette, X } from 'lucide-react'
import type { ProductSlideDraft } from './helpers'

interface EyeDropperCtor {
  new (): { open: () => Promise<{ sRGBHex: string }> }
}

interface VariantColorPickerModalProps {
  variantLabel: string
  currentColor: string
  slides: ProductSlideDraft[]
  initialSlideIndex: number
  imageUrl: string
  getSlideThumbUrl: (slide: ProductSlideDraft | undefined, imageUrl: string) => string
  onPickColor: (hex: string) => void
  onClose: () => void
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase()
}

export function VariantColorPickerModal({
  variantLabel,
  currentColor,
  slides,
  initialSlideIndex,
  imageUrl,
  getSlideThumbUrl,
  onPickColor,
  onClose,
}: VariantColorPickerModalProps) {
  const [activeSlideIdx, setActiveSlideIdx] = useState(
    initialSlideIndex >= 0 && initialSlideIndex < slides.length ? initialSlideIndex : 0,
  )
  const [hoverColor, setHoverColor] = useState<string | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const activeUrl = getSlideThumbUrl(slides[activeSlideIdx], imageUrl)
  const hasNativeEyeDropper =
    typeof window !== 'undefined' &&
    typeof (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper === 'function'

  useEffect(() => {
    canvasRef.current = null
    setHoverColor(null)
  }, [activeUrl])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const readPixelHex = useCallback((e: MouseEvent<HTMLImageElement>): string | null => {
    const img = imgRef.current
    if (!img || !img.naturalWidth || !img.naturalHeight) return null
    const rect = img.getBoundingClientRect()
    if (!rect.width || !rect.height) return null

    const relX = (e.clientX - rect.left) / rect.width
    const relY = (e.clientY - rect.top) / rect.height
    const px = Math.max(0, Math.min(img.naturalWidth - 1, Math.floor(relX * img.naturalWidth)))
    const py = Math.max(0, Math.min(img.naturalHeight - 1, Math.floor(relY * img.naturalHeight)))

    try {
      if (!canvasRef.current) {
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) return null
        ctx.drawImage(img, 0, 0)
        canvasRef.current = canvas
      }
      const ctx = canvasRef.current.getContext('2d', { willReadFrequently: true })
      if (!ctx) return null
      const data = ctx.getImageData(px, py, 1, 1).data
      return rgbToHex(data[0], data[1], data[2])
    } catch {
      return null
    }
  }, [])

  const handleNativeEyeDropper = async () => {
    const EyeDropperApi = (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper
    if (typeof EyeDropperApi !== 'function') return
    try {
      const result = await new EyeDropperApi().open()
      if (result?.sRGBHex) {
        onPickColor(result.sRGBHex.toUpperCase())
      }
    } catch {
      // User cancelled native eyedropper
    }
  }

  const previewHex = hoverColor || currentColor

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ընտրել գույնը նկարից"
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#F1F5F9] px-4 py-3">
          <div className="min-w-0">
            <h4 className="truncate text-sm font-bold text-[#1A2433]">
              Ընտրել գույնը նկարից{variantLabel ? ` · ${variantLabel}` : ''}
            </h4>
            <p className="text-[11px] text-[#64748B]">
              Շարժեք մկնիկը նկարի վրա և սեղմեք ցանկացած կետի վրա
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Փակել"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#1A2433]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4">
          {activeUrl ? (
            <div className="flex justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2">
              <img
                ref={imgRef}
                src={activeUrl}
                crossOrigin="anonymous"
                alt="Ընտրել գույնը նկարից"
                draggable={false}
                onMouseMove={(e) => {
                  const hex = readPixelHex(e)
                  if (hex) setHoverColor(hex)
                }}
                onMouseLeave={() => setHoverColor(null)}
                onClick={(e) => {
                  const hex = readPixelHex(e)
                  if (hex) onPickColor(hex)
                }}
                className="max-h-[52vh] w-auto cursor-crosshair select-none rounded-lg object-contain"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] py-10 text-center text-xs text-[#64748B]">
              Նկար չի գտնվել
            </div>
          )}

          {slides.length > 1 && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              {slides.map((s, idx) => {
                const thumb = getSlideThumbUrl(s, imageUrl)
                if (!thumb) return null
                const isSelected = idx === activeSlideIdx
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setActiveSlideIdx(idx)}
                    className={`h-11 w-11 overflow-hidden rounded-lg border-2 transition-all ${
                      isSelected
                        ? 'border-[#10B468] ring-2 ring-[#10B468]/25'
                        : 'border-[#E5E7EB] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={thumb} alt={`Սլայդ ${idx + 1}`} className="h-full w-full object-cover" />
                  </button>
                )
              })}
            </div>
          )}

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3">
            <div className="flex items-center gap-2">
              <span
                className="h-7 w-7 rounded-lg border border-[#D1D5DB] shadow-2xs"
                style={{ backgroundColor: previewHex }}
              />
              <span className="font-mono text-xs font-bold text-[#1A2433]">{previewHex}</span>
            </div>

            {hasNativeEyeDropper && (
              <button
                type="button"
                onClick={() => void handleNativeEyeDropper()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-semibold text-[#334155] transition-colors hover:border-[#10B468] hover:bg-[#ECF9F2] hover:text-[#0E9F5A]"
              >
                <Pipette className="h-3.5 w-3.5" />
                Էկրանի պիպետկա
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
