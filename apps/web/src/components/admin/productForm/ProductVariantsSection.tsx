import { useState } from 'react'
import { Palette, Plus, Sparkles } from 'lucide-react'
import { ADMIN_LABEL_CLASS } from '../AdminFormControls'
import type { ProductSlideDraft } from './helpers'
import { VariantColorPickerModal } from './VariantColorPickerModal'
import { VariantDraftCard } from './VariantDraftCard'

export interface ProductVariantDraft {
  id: string
  label: string
  color: string
  stock: string
  slideIndex: number
  slideIndices: number[]
  image?: string
  sku?: string
  name?: string
  price?: string
  oldPrice?: string
  discountPercent?: string
  costPrice?: string
  unit?: string
  description?: string
}

interface ProductVariantsSectionProps {
  variants: ProductVariantDraft[]
  slides: ProductSlideDraft[]
  imageUrl: string
  onChange: (next: ProductVariantDraft[]) => void
  onSelectSlide: (key: string) => Promise<void>
}

function getSlideThumbUrl(
  slide: ProductSlideDraft | undefined,
  imageUrl: string,
): string {
  if (!slide) return ''
  return slide.previewUrl || slide.existingUrl || (slide.role === 'main' ? imageUrl : '')
}

export function ProductVariantsSection({
  variants,
  slides,
  imageUrl,
  onChange,
  onSelectSlide,
}: ProductVariantsSectionProps) {
  const [canvasPickerIdx, setCanvasPickerIdx] = useState<number | null>(null)

  const totalVariantStock = variants.reduce(
    (sum, v) => sum + Math.max(0, Math.trunc(Number(v.stock) || 0)),
    0,
  )

  const handleAddVariant = () => {
    const usedSlides = new Set(variants.flatMap((v) => v.slideIndices))
    let nextSlideIdx = 0
    for (let i = 0; i < slides.length; i++) {
      if (!usedSlides.has(i)) {
        nextSlideIdx = i
        break
      }
    }
    const clampedIdx = Math.min(nextSlideIdx, Math.max(0, slides.length - 1))
    const defaultColors = ['#2563EB', '#FACC15', '#F97316', '#16A34A', '#DC2626', '#9333EA']
    const color = defaultColors[variants.length % defaultColors.length]
    const next: ProductVariantDraft = {
      id: `v-${Date.now().toString(36).slice(-4)}-${variants.length + 1}`,
      label: '',
      color,
      stock: '10',
      slideIndex: clampedIdx,
      slideIndices: [clampedIdx],
    }
    onChange([...variants, next])
  }

  const handleCreateFromAllSlides = () => {
    const defaultColors = ['#2563EB', '#FACC15', '#F97316', '#16A34A', '#DC2626', '#9333EA']
    const created: ProductVariantDraft[] = slides.map((s, idx) => ({
      id: `v-${Date.now().toString(36).slice(-4)}-${idx + 1}`,
      label: '',
      color: defaultColors[idx % defaultColors.length],
      stock: '10',
      slideIndex: idx,
      slideIndices: [idx],
      image: getSlideThumbUrl(s, imageUrl) || undefined,
    }))
    onChange(created)
  }

  const updateVariant = (idx: number, patch: Partial<ProductVariantDraft>) => {
    onChange(variants.map((v, i) => (i === idx ? { ...v, ...patch } : v)))
  }

  const toggleVariantSlide = (variantIdx: number, slideIdx: number) => {
    const current = variants[variantIdx]
    const has = current.slideIndices.includes(slideIdx)
    let nextIndices: number[]
    if (has) {
      if (current.slideIndices.length <= 1) return // keep at least 1 slide per color
      nextIndices = current.slideIndices.filter((n) => n !== slideIdx)
    } else {
      nextIndices = [...current.slideIndices, slideIdx].sort((a, b) => a - b)
    }
    updateVariant(variantIdx, {
      slideIndices: nextIndices,
      slideIndex: nextIndices[0] ?? 0,
    })
    if (slides[slideIdx]) void onSelectSlide(slides[slideIdx].key)
  }

  const removeVariant = (idx: number) => {
    if (canvasPickerIdx === idx) setCanvasPickerIdx(null)
    onChange(variants.filter((_, i) => i !== idx))
  }

  const handlePipetteClick = async (idx: number) => {
    const variant = variants[idx]
    const slide = slides[variant.slideIndex]
    if (slide) {
      void onSelectSlide(slide.key)
    }
    setCanvasPickerIdx(idx)
  }

  const pickerVariant = canvasPickerIdx !== null ? variants[canvasPickerIdx] : null

  return (
    <div className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC]/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className={`${ADMIN_LABEL_CLASS} mb-0 flex items-center gap-1.5`}>
            <Palette className="h-3.5 w-3.5 text-[#10B468]" />
            Գույնի / բույրի տարբերակներ (ըստ ցանկության)
          </span>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            Յուրաքանչյուր գույնի համար նշեք իր նկարները (1 կամ մի քանի սլայդ)։ Ապրանքի էջում հաճախորդը կտեսնի միայն ընտրված գույնի նկարները։
          </p>
        </div>

        <div className="flex items-center gap-2">
          {variants.length === 0 && slides.length > 1 && (
            <button
              type="button"
              onClick={handleCreateFromAllSlides}
              className="inline-flex items-center gap-1 rounded-lg border border-[#A8EDCC] bg-[#ECF9F2] px-2.5 py-1.5 text-[11px] font-bold text-[#0E9F5A] transition-colors hover:bg-[#D8F3E5]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ստեղծել {slides.length} սլայդից
            </button>
          )}
          <button
            type="button"
            onClick={handleAddVariant}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#1A2433] transition-colors hover:border-[#10B468] hover:text-[#0E9F5A]"
          >
            <Plus className="h-3.5 w-3.5" />
            Ավելացնել գույն
          </button>
        </div>
      </div>

      {variants.length > 0 && (
        <>
          <div className="space-y-2.5">
            {variants.map((variant, idx) => (
              <VariantDraftCard
                key={variant.id}
                variant={variant}
                index={idx}
                slides={slides}
                imageUrl={imageUrl}
                getSlideThumbUrl={getSlideThumbUrl}
                onUpdate={updateVariant}
                onRemove={removeVariant}
                onPipetteClick={handlePipetteClick}
                onToggleSlide={toggleVariantSlide}
              />
            ))}
          </div>

          <div className="flex items-center justify-between rounded-lg bg-[#ECF9F2] px-3 py-1.5 text-[11px] font-semibold text-[#0E9F5A]">
            <span>Ընդհանուր պահեստի մնացորդը հաշվարկվում է ըստ տարբերակների</span>
            <span className="tabular-nums font-extrabold">{totalVariantStock} հատ</span>
          </div>
        </>
      )}

      {canvasPickerIdx !== null && pickerVariant && (
        <VariantColorPickerModal
          variantLabel={pickerVariant.label}
          currentColor={pickerVariant.color}
          slides={slides}
          initialSlideIndex={pickerVariant.slideIndex}
          imageUrl={imageUrl}
          getSlideThumbUrl={getSlideThumbUrl}
          onPickColor={(hex) => {
            updateVariant(canvasPickerIdx, { color: hex })
            setCanvasPickerIdx(null)
          }}
          onClose={() => setCanvasPickerIdx(null)}
        />
      )}
    </div>
  )
}

