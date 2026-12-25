import type { ChangeEvent, MutableRefObject, RefObject } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { ADMIN_INPUT_CLASS, ADMIN_LABEL_CLASS } from '../AdminFormControls'
import { ImageCropEditor } from '../ImageCropEditor'
import type { ProductSlideDraft } from './helpers'
import type { ProductVariantDraft } from './ProductVariantsSection'

interface ProductMediaSectionProps {
  slides: ProductSlideDraft[]
  visibleSlideIndices?: number[]
  sectionTitle?: string
  sectionColor?: string
  variants?: ProductVariantDraft[]
  activeSlide: ProductSlideDraft | undefined
  activeSourceUrl: string
  imageUrl: string
  onImageUrlChange: (url: string) => void
  onSelectSlide: (key: string) => Promise<void>
  onActiveFileSelected: (file: File) => void
  onAddGallerySlides: (e: ChangeEvent<HTMLInputElement>) => void
  onRemoveSlide: (slide: ProductSlideDraft, globalIdx: number) => void
  onRestoreOriginal?: () => void
  onCropDirtyChange: (dirty: boolean) => void
  cropExportRef: MutableRefObject<(() => Promise<File | null>) | null>
  addSlideInputRef: RefObject<HTMLInputElement | null>
}

export function ProductMediaSection({
  slides,
  visibleSlideIndices,
  sectionTitle,
  sectionColor,
  variants = [],
  activeSlide,
  activeSourceUrl,
  imageUrl,
  onImageUrlChange,
  onSelectSlide,
  onActiveFileSelected,
  onAddGallerySlides,
  onRemoveSlide,
  onRestoreOriginal,
  onCropDirtyChange,
  cropExportRef,
  addSlideInputRef,
}: ProductMediaSectionProps) {
  const displayEntries = visibleSlideIndices
    ? visibleSlideIndices
        .map((globalIdx) => ({ slide: slides[globalIdx], globalIdx }))
        .filter((e): e is { slide: ProductSlideDraft; globalIdx: number } => Boolean(e.slide))
    : slides.map((slide, globalIdx) => ({ slide, globalIdx }))

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        {sectionColor && (
          <span
            className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/20"
            style={{ backgroundColor: sectionColor }}
          />
        )}
        <span className={`${ADMIN_LABEL_CLASS} mb-0`}>
          {sectionTitle ?? `Ապրանքի նկարներ (${displayEntries.length})`}
        </span>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <ImageCropEditor
            label=""
            aspectRatio={1}
            outputWidth={800}
            outputHeight={800}
            maxFrameWidthClass="max-w-[290px]"
            sourceUrl={activeSourceUrl}
            onFileSelected={onActiveFileSelected}
            selectedFileName={activeSlide?.newFile?.name}
            onTransformChange={onCropDirtyChange}
            onRestoreOriginal={onRestoreOriginal}
            canRestoreOriginal={Boolean(
              activeSlide &&
                (activeSlide.originalPreviewUrl !== undefined ||
                  activeSlide.newFile?.name.startsWith('cropped-')),
            )}
            exportRef={cropExportRef}
          />
        </div>

        <div className="flex shrink-0 flex-row flex-wrap gap-2.5 sm:w-[80px] sm:flex-col">
          {displayEntries.map(({ slide: s, globalIdx }, localIdx) => {
            const thumbSrc =
              s.previewUrl || s.existingUrl || (s.role === 'main' ? imageUrl : '')
            const isSelected = s.key === activeSlide?.key
            const ownerColors = !visibleSlideIndices
              ? variants
                  .filter((v) => v.slideIndices.includes(globalIdx))
                  .map((v) => v.color)
              : []

            return (
              <div
                key={s.key}
                className={`group/thumb relative h-16 w-16 overflow-hidden rounded-lg border bg-[#F8FAFC] transition-all ${
                  isSelected
                    ? 'border-[#10B468] ring-2 ring-[#10B468]/25'
                    : 'border-[#E5E7EB] hover:border-[#A8EDCC]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => void onSelectSlide(s.key)}
                  className="h-full w-full rounded-lg active:scale-100"
                  title={s.role === 'main' ? 'Հիմնական նկար' : `Նկար ${localIdx + 1}`}
                >
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt={`Նկար ${localIdx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[11px] font-bold text-[#94A3B8]">
                      {localIdx + 1}
                    </span>
                  )}
                </button>

                {ownerColors.length > 0 && (
                  <div className="pointer-events-none absolute bottom-1 left-1 flex items-center gap-0.5 rounded-full bg-white/90 px-1 py-0.5 shadow-xs">
                    {ownerColors.slice(0, 4).map((hex, cIdx) => (
                      <span
                        key={`${hex}-${cIdx}`}
                        className="h-2.5 w-2.5 rounded-full border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}

                {(s.role === 'gallery' || thumbSrc) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onRemoveSlide(s, globalIdx)
                    }}
                    aria-label="Ջնջել նկարը"
                    title={visibleSlideIndices ? 'Հեռացնել այս գույնից' : 'Ջնջել նկարը'}
                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-md bg-white/90 text-rose-600 opacity-0 shadow-xs transition-opacity group-hover/thumb:opacity-100 hover:bg-rose-50 max-sm:opacity-95"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            )
          })}

          <input
            id="product-gallery-files"
            name="galleryFiles"
            ref={addSlideInputRef}
            type="file"
            multiple
            aria-label="Ավելացնել նկար"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={onAddGallerySlides}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => addSlideInputRef.current?.click()}
            title={visibleSlideIndices ? 'Ավելացնել նկար այս գույնի համար' : 'Ավելացնել սլայդ նկար'}
            className="flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A] transition-colors hover:bg-[#E6FCF1]"
          >
            <Plus className="h-4 w-4" />
            <span className="text-[10px] font-bold">Նկար</span>
          </button>
        </div>
      </div>

      {!visibleSlideIndices && activeSlide?.role === 'main' && (
        <div>
          <input
            id="product-image-url"
            name="imageUrl"
            type="text"
            inputMode="url"
            aria-label="Հիմնական նկարի հղում"
            value={imageUrl}
            onChange={(e) => onImageUrlChange(e.target.value)}
            placeholder="Կամ տեղադրեք հիմնական նկարի հղում (https://... կամ /images/...)"
            className={ADMIN_INPUT_CLASS}
          />
        </div>
      )}
    </div>
  )
}
