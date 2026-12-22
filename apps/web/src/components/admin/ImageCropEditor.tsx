import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent,
  type WheelEvent,
} from 'react'
import { validateImageFile } from '~/utils/imageFile'
import { Camera, ImagePlus, Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { ADMIN_LABEL_CLASS } from './AdminFormControls'

export interface CropTransform {
  zoom: number
  offsetX: number
  offsetY: number
}

interface ImageCropEditorProps {
  label: string
  aspectRatio: number
  outputWidth: number
  outputHeight: number
  sourceUrl: string
  onFileSelected: (file: File) => void
  selectedFileName?: string
  onTransformChange: (dirty: boolean) => void
  exportRef: React.MutableRefObject<(() => Promise<File | null>) | null>
  maxFrameWidthClass?: string
}

export function ImageCropEditor({
  label,
  aspectRatio,
  outputWidth,
  outputHeight,
  sourceUrl,
  onFileSelected,
  selectedFileName,
  onTransformChange,
  exportRef,
  maxFrameWidthClass,
}: ImageCropEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null)
  const [frameSize, setFrameSize] = useState<{ w: number; h: number }>({ w: 460, h: 460 / aspectRatio })
  const [zoom, setZoom] = useState(1)
  const [offsetX, setOffsetX] = useState(0)
  const [offsetY, setOffsetY] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [imgError, setImgError] = useState(false)

  const dragRef = useRef<{
    active: boolean
    startX: number
    startY: number
    origX: number
    origY: number
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 })

  // Measure frame width/height for accurate preview & export scaling
  useEffect(() => {
    const el = frameRef.current
    if (!el) return
    const update = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        setFrameSize({ w: rect.width, h: rect.height })
      }
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Reset crop when source image changes
  useEffect(() => {
    setZoom(1)
    setOffsetX(0)
    setOffsetY(0)
    setDirty(false)
    setImgError(false)
    onTransformChange(false)
    const el = imgRef.current
    if (el && el.complete && el.naturalWidth > 0 && el.naturalHeight > 0) {
      setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight })
    } else {
      setNaturalSize(null)
    }
  }, [sourceUrl, onTransformChange])

  // Compute cover base dimensions inside current frame
  const getBaseDims = useCallback(
    (natW: number, natH: number, boxW: number, boxH: number) => {
      const imgAspect = natW / natH
      const boxAspect = boxW / boxH
      if (imgAspect > boxAspect) {
        return { w: boxH * imgAspect, h: boxH }
      }
      return { w: boxW, h: boxW / imgAspect }
    },
    [],
  )

  const getContainZoom = useCallback(
    (natW: number, natH: number, boxW: number, boxH: number) => {
      const base = getBaseDims(natW, natH, boxW, boxH)
      const scaleW = boxW / base.w
      const scaleH = boxH / base.h
      return Math.max(0.4, Math.min(1, Math.min(scaleW, scaleH)))
    },
    [getBaseDims],
  )

  const markDirty = useCallback(() => {
    setDirty(true)
    onTransformChange(true)
  }, [onTransformChange])

  // Expose canvas export function to parent modal
  useEffect(() => {
    const isExternalUrl =
      /^https?:\/\//i.test(sourceUrl) &&
      typeof window !== 'undefined' &&
      !sourceUrl.startsWith(window.location.origin)

    exportRef.current = async () => {
      if (!sourceUrl) return null
      const canvas = document.createElement('canvas')
      canvas.width = outputWidth
      canvas.height = outputHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) return null

      let drawSource: HTMLImageElement | null = null
      const domImg = imgRef.current
      if (domImg && domImg.complete && domImg.naturalWidth > 0) {
        drawSource = domImg
      } else {
        const img = new Image()
        if (isExternalUrl) {
          img.crossOrigin = 'anonymous'
        }
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve()
          img.onerror = () => reject(new Error('Չհաջողվեց բեռնել նկարը կտրելու համար'))
          img.src = sourceUrl
        })
        drawSource = img
      }

      const natW = drawSource.naturalWidth || naturalSize?.w || outputWidth
      const natH = drawSource.naturalHeight || naturalSize?.h || outputHeight

      ctx.fillStyle = '#14201A'
      ctx.fillRect(0, 0, outputWidth, outputHeight)

      const base = getBaseDims(natW, natH, outputWidth, outputHeight)
      const drawW = base.w * zoom
      const drawH = base.h * zoom

      // Scale preview pixel offsets to output canvas pixel offsets
      const scaleToOutX = frameSize.w > 0 ? outputWidth / frameSize.w : 1
      const scaleToOutY = frameSize.h > 0 ? outputHeight / frameSize.h : 1
      const dx = (outputWidth - drawW) / 2 + offsetX * scaleToOutX
      const dy = (outputHeight - drawH) / 2 + offsetY * scaleToOutY

      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(drawSource, dx, dy, drawW, drawH)

      let blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', 0.92),
      )
      let ext = 'webp'
      let mime = 'image/webp'
      if (!blob) {
        blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92),
        )
        ext = 'jpg'
        mime = 'image/jpeg'
      }
      if (!blob) return null
      return new File([blob], `cropped-${Date.now()}.${ext}`, { type: mime })
    }
    return () => {
      exportRef.current = null
    }
  }, [exportRef, sourceUrl, naturalSize, outputWidth, outputHeight, zoom, offsetX, offsetY, frameSize, getBaseDims])

  const [fileError, setFileError] = useState<string | null>(null)

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const problem = validateImageFile(file)
    if (problem) {
      setFileError(problem)
      return
    }
    setFileError(null)
    onFileSelected(file)
  }

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!sourceUrl) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    setIsDragging(true)
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offsetX,
      origY: offsetY,
    }
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    setOffsetX(dragRef.current.origX + dx)
    setOffsetY(dragRef.current.origY + dy)
    markDirty()
  }

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return
    dragRef.current.active = false
    setIsDragging(false)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (!sourceUrl || (!e.ctrlKey && !e.metaKey)) return
    e.preventDefault()
    const delta = e.deltaY < 0 ? 0.08 : -0.08
    setZoom((z) => {
      const next = Math.min(3, Math.max(0.4, Number((z + delta).toFixed(2))))
      return next
    })
    markDirty()
  }

  const handleFitContain = () => {
    if (!naturalSize) return
    setZoom(Number(getContainZoom(naturalSize.w, naturalSize.h, frameSize.w, frameSize.h).toFixed(2)))
    setOffsetX(0)
    setOffsetY(0)
    markDirty()
  }

  const handleResetCover = () => {
    setZoom(1)
    setOffsetX(0)
    setOffsetY(0)
    markDirty()
  }

  const baseDims = naturalSize
    ? getBaseDims(naturalSize.w, naturalSize.h, frameSize.w, frameSize.h)
    : null

  return (
    <div className="space-y-2.5">
      {label && <span className={ADMIN_LABEL_CLASS}>{label}</span>}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Live Storefront-Aspect Interactive Preview Frame */}
      <div
        ref={frameRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        style={{ aspectRatio: String(aspectRatio) }}
        className={`group relative w-full ${maxFrameWidthClass ?? ''} overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#14201A] select-none touch-none ${
          sourceUrl ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
      >
        {sourceUrl && !imgError ? (
          <>
            <img
              ref={imgRef}
              src={sourceUrl}
              alt="Կադրի նախադիտում"
              crossOrigin={
                /^https?:\/\//i.test(sourceUrl) &&
                typeof window !== 'undefined' &&
                !sourceUrl.startsWith(window.location.origin)
                  ? 'anonymous'
                  : undefined
              }
              draggable={false}
              onLoad={(e) => {
                const img = e.currentTarget
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setImgError(false)
                  setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight })
                }
              }}
              onError={() => setImgError(true)}
              style={
                baseDims
                  ? {
                      width: `${baseDims.w}px`,
                      height: `${baseDims.h}px`,
                      left: '50%',
                      top: '50%',
                      transform: `translate(calc(-50% + ${offsetX}px), calc(-50% + ${offsetY}px)) scale(${zoom})`,
                      transformOrigin: 'center center',
                    }
                  : {
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                    }
              }
              className="pointer-events-none absolute max-w-none"
            />
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                fileInputRef.current?.click()
              }}
              aria-label="Փոխել նկարը"
              title="Փոխել նկարը"
              className="absolute right-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-lg bg-white/90 text-[#1A2433] opacity-0 shadow-md backdrop-blur-xs transition-all duration-150 group-hover:opacity-100 hover:bg-white hover:text-[#0E9F5A] max-sm:opacity-95"
            >
              <Camera className="h-4 w-4" />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F8FAFC] text-[#8D9299] transition-colors hover:bg-[#F3FDF8] hover:text-[#0E9F5A]"
          >
            <ImagePlus className="h-7 w-7" />
            <span className="text-xs font-semibold">
              {imgError
                ? 'Նկարը չի գտնվել — սեղմեք՝ նոր նկար ընտրելու համար'
                : 'Սեղմեք՝ նկար ընտրելու համար'}
            </span>
          </button>
        )}
      </div>

      {/* Zoom & Fit Controls */}
      {sourceUrl && !imgError && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2">
          <div className="flex min-w-[200px] flex-1 items-center gap-2">
            <button
              type="button"
              aria-label="Փոքրացնել"
              onClick={() => {
                setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))
                markDirty()
              }}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-[#45505E] transition-colors hover:border-[#A8EDCC] hover:text-[#0E9F5A]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <div className="relative flex h-6 flex-1 items-center">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                <div
                  className="h-full rounded-full bg-[#10B468] transition-[width] duration-75"
                  style={{ width: `${((zoom - 0.4) / (3 - 0.4)) * 100}%` }}
                />
              </div>
              <div
                className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#10B468] bg-white shadow-sm"
                style={{ left: `${((zoom - 0.4) / (3 - 0.4)) * 100}%` }}
              />
              <input
                type="range"
                min={0.4}
                max={3}
                step={0.02}
                value={zoom}
                onChange={(e) => {
                  setZoom(Number(e.target.value))
                  markDirty()
                }}
                aria-label="Մասշտաբ"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
            <button
              type="button"
              aria-label="Մեծացնել"
              onClick={() => {
                setZoom((z) => Math.min(3, Number((z + 0.1).toFixed(2))))
                markDirty()
              }}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-[#45505E] transition-colors hover:border-[#A8EDCC] hover:text-[#0E9F5A]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <span className="w-11 text-right text-[11px] font-bold tabular-nums text-[#1A2433]">
              {Math.round(zoom * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleFitContain}
              title="Տեղավորել ամբողջ նկարը կադրի մեջ"
              className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-semibold text-[#45505E] hover:border-[#A8EDCC] hover:text-[#0E9F5A]"
            >
              <Minimize2 className="h-3 w-3" />
              <span>Տեղավորել</span>
            </button>
            <button
              type="button"
              onClick={handleResetCover}
              title="Լցնել կադրը և կենտրոնացնել"
              className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-semibold text-[#45505E] hover:border-[#A8EDCC] hover:text-[#0E9F5A]"
            >
              <Maximize2 className="h-3 w-3" />
              <span>Լցնել</span>
            </button>
            <button
              type="button"
              onClick={handleResetCover}
              title="Սկզբնական դիրք"
              className="rounded-md border border-[#E5E7EB] bg-white p-1 text-[#45505E] hover:border-[#A8EDCC] hover:text-[#0E9F5A]"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {fileError && (
        <p role="alert" className="text-[11px] font-medium text-rose-600">
          {fileError}
        </p>
      )}
      {selectedFileName && (
        <p className="text-[11px] font-medium text-[#0E9F5A]">Ընտրված ֆայլ՝ {selectedFileName}</p>
      )}
    </div>
  )
}
