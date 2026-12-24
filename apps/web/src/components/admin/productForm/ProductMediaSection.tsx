import type { ChangeEvent, MutableRefObject, RefObject } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { ADMIN_INPUT_CLASS, ADMIN_LABEL_CLASS } from '../AdminFormControls'
import { ImageCropEditor } from '../ImageCropEditor'
import type { ProductSlideDraft } from './helpers'

interface ProductMediaSectionProps {
  slides: ProductSlideDraft[]
  activeSlide: ProductSlideDraft | undefined
  activeSourceUrl: string
  imageUrl: string
  onImageUrlChange: (url: string) => void
  onSelectSlide: (key: string) => Promise<void>
  onActiveFileSelected: (file: File) => void
  onAddGallerySlides: (e: ChangeEvent<HTMLInputElement>) => void
  onRemoveSlide: (slide: ProductSlideDraft) => void
  onCropDirtyChange: (dirty: boolean) => void
  cropExportRef: MutableRefObject<(() => Promise<File | null>) | null>
  addSlideInputRef: RefObject<HTMLInputElement | null>
}

export function ProductMediaSection({
  slides,
  activeSlide,
  activeSourceUrl,
  imageUrl,
  onImageUrlChange,
  onSelectSlide,
  onActiveFileSelected,
  onAddGallerySlides,
  onRemoveSlide,
  onCropDirtyChange,
  cropExportRef,
  addSlideInputRef,
}: ProductMediaSectionProps) {
  return (
    <div className="space-y-3">
      <span className={ADMIN_LABEL_CLASS}>Ապրանքի նկարներ (սլայդ)</span>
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
            exportRef={cropExportRef}
          />
        </div>

        <div className="flex shrink-0 flex-row flex-wrap gap-2.5 sm:w-[80px] sm:flex-col">
          {slides.map((s, idx) => {
            const thumbSrc =
              s.previewUrl || s.existingUrl || (s.role === 'main' ? imageUrl : '')
            const isSelected = s.key === activeSlide?.key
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
                  title={s.role === 'main' ? 'Հիմնական նկար' : `Սլայդ ${idx + 1}`}
                >
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt={`Սլայդ ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[11px] font-bold text-[#94A3B8]">
                      {idx + 1}
                    </span>
                  )}
                </button>
                {(s.role === 'gallery' || thumbSrc) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onRemoveSlide(s)
                    }}
                    aria-label="Ջնջել նկարը"
                    title="Ջնջել նկարը"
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
            aria-label="Ավելացնել սլայդ նկարներ"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={onAddGallerySlides}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => addSlideInputRef.current?.click()}
            title="Ավելացնել սլայդ նկար"
            className="flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#A8EDCC] bg-[#F3FDF8] text-[#0E9F5A] transition-colors hover:bg-[#E6FCF1]"
          >
            <Plus className="h-4 w-4" />
            <span className="text-[10px] font-bold">Սլայդ</span>
          </button>
        </div>
      </div>

      {activeSlide?.role === 'main' && (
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
