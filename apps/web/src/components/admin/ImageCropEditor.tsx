import type { MutableRefObject } from 'react'
import { Camera, ImagePlus, Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { ADMIN_LABEL_CLASS } from './AdminFormControls'
import { isExternalImageUrl, type CropTransform } from './imageCrop/cropGeometry'
import { useImageCrop } from './imageCrop/useImageCrop'

export type { CropTransform }

interface ImageCropEditorProps {
  label: string
  aspectRatio: number
  outputWidth: number
  outputHeight: number
  sourceUrl: string
  onFileSelected: (file: File) => void
  selectedFileName?: string
  onTransformChange: (dirty: boolean) => void
  onRestoreOriginal?: () => void
  canRestoreOriginal?: boolean
  exportRef: MutableRefObject<(() => Promise<File | null>) | null>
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
  onRestoreOriginal,
  canRestoreOriginal = false,
  exportRef,
  maxFrameWidthClass,
}: ImageCropEditorProps) {
  const crop = useImageCrop({
    aspectRatio,
    outputWidth,
    outputHeight,
    sourceUrl,
    onFileSelected,
    onTransformChange,
    exportRef,
  })

  return (
    <div className="space-y-2.5">
      {label && <span className={ADMIN_LABEL_CLASS}>{label}</span>}
      <input
        ref={crop.fileInputRef}
        name="cropImageFile"
        type="file"
        aria-label="Ընտրել նկար"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={crop.handleFileChange}
        className="hidden"
      />

      <div
        ref={crop.frameRef}
        onPointerDown={crop.handlePointerDown}
        onPointerMove={crop.handlePointerMove}
        onPointerUp={crop.handlePointerUp}
        onPointerCancel={crop.handlePointerUp}
        style={{ aspectRatio: String(aspectRatio) }}
        className={`group relative w-full ${maxFrameWidthClass ?? ''} overflow-hidden rounded-xl border border-[#E5E7EB] select-none touch-none ${
          sourceUrl && !crop.imgError
            ? `bg-white ${crop.isDragging ? 'cursor-grabbing' : 'cursor-grab'}`
            : 'bg-[#F8FAFC]'
        }`}
      >
        {sourceUrl && !crop.imgError ? (
          <>
            <img
              ref={crop.imgRef}
              src={sourceUrl}
              alt="Կադրի նախադիտում"
              crossOrigin={isExternalImageUrl(sourceUrl) ? 'anonymous' : undefined}
              draggable={false}
              onLoad={(e) => {
                const img = e.currentTarget
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  crop.setImgError(false)
                  crop.setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight })
                }
              }}
              onError={() => crop.setImgError(true)}
              style={
                crop.baseDims
                  ? {
                      width: `${crop.baseDims.w}px`,
                      height: `${crop.baseDims.h}px`,
                      left: '50%',
                      top: '50%',
                      transform: `translate(calc(-50% + ${crop.offsetX}px), calc(-50% + ${crop.offsetY}px)) scale(${crop.zoom})`,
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
                crop.fileInputRef.current?.click()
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
            onClick={() => crop.fileInputRef.current?.click()}
            className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-xl bg-[#F8FAFC] text-[#8D9299] transition-colors hover:bg-[#F3FDF8] hover:text-[#0E9F5A] active:scale-100"
          >
            <ImagePlus className="h-7 w-7" />
            <span className="text-xs font-semibold">
              {crop.imgError
                ? 'Նկարը չի գտնվել — սեղմեք՝ նոր նկար ընտրելու համար'
                : 'Սեղմեք՝ նկար ընտրելու համար'}
            </span>
          </button>
        )}
      </div>

      {sourceUrl && !crop.imgError && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2">
          <div className="flex min-w-[200px] flex-1 items-center gap-2">
            <button
              type="button"
              aria-label="Փոքրացնել"
              onClick={() => crop.adjustZoom(-0.1)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-[#45505E] transition-colors hover:border-[#A8EDCC] hover:text-[#0E9F5A]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <div className="relative flex h-6 flex-1 items-center">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                <div
                  className="h-full rounded-full bg-[#10B468] transition-[width] duration-75"
                  style={{ width: `${((crop.zoom - 0.4) / (3 - 0.4)) * 100}%` }}
                />
              </div>
              <div
                className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#10B468] bg-white shadow-sm"
                style={{ left: `${((crop.zoom - 0.4) / (3 - 0.4)) * 100}%` }}
              />
              <input
                name="cropZoom"
                type="range"
                min={0.4}
                max={3}
                step={0.02}
                value={crop.zoom}
                onChange={(e) => crop.setZoomValue(Number(e.target.value))}
                aria-label="Մասշտաբ"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
            <button
              type="button"
              aria-label="Մեծացնել"
              onClick={() => crop.adjustZoom(0.1)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E5E7EB] bg-white text-[#45505E] transition-colors hover:border-[#A8EDCC] hover:text-[#0E9F5A]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <span className="w-11 text-right text-[11px] font-bold tabular-nums text-[#1A2433]">
              {Math.round(crop.zoom * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={crop.handleFitContain}
              title="Տեղավորել ամբողջ նկարը կադրի մեջ"
              className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-semibold text-[#45505E] hover:border-[#A8EDCC] hover:text-[#0E9F5A]"
            >
              <Minimize2 className="h-3 w-3" />
              <span>Տեղավորել</span>
            </button>
            <button
              type="button"
              onClick={crop.handleResetCover}
              title="Լցնել կադրը և կենտրոնացնել"
              className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-semibold text-[#45505E] hover:border-[#A8EDCC] hover:text-[#0E9F5A]"
            >
              <Maximize2 className="h-3 w-3" />
              <span>Լցնել</span>
            </button>
            <button
              type="button"
              onClick={() => {
                crop.handleResetCover()
                if (canRestoreOriginal) onRestoreOriginal?.()
              }}
              title="Վերականգնել օրիգինալ նկարը և սկզբնական դիրքը"
              className="rounded-md border border-[#E5E7EB] bg-white p-1 text-[#45505E] hover:border-[#A8EDCC] hover:text-[#0E9F5A]"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {crop.fileError && (
        <p role="alert" className="text-[11px] font-medium text-rose-600">
          {crop.fileError}
        </p>
      )}
      {(selectedFileName || canRestoreOriginal) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          {selectedFileName ? (
            <span className="font-medium text-[#0E9F5A]">Ընտրված ֆայլ՝ {selectedFileName}</span>
          ) : <span />}
          {canRestoreOriginal && onRestoreOriginal && (
            <button
              type="button"
              onClick={() => {
                crop.handleResetCover()
                onRestoreOriginal()
              }}
              className="font-bold text-amber-700 underline hover:text-amber-900"
            >
              Վերականգնել օրիգինալը
            </button>
          )}
        </div>
      )}
    </div>
  )
}
