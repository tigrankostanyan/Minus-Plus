import { useRef, useState } from 'react'
import { Check, Palette, Pipette, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { ADMIN_INPUT_CLASS, ADMIN_LABEL_CLASS } from '../AdminFormControls'
import type { ProductSlideDraft } from './helpers'

export interface ProductVariantDraft {
  id: string
  label: string
  color: string
  stock: string
  slideIndex: number
  slideIndices: number[]
  image?: string
}

interface ProductVariantsSectionProps {
  variants: ProductVariantDraft[]
  slides: ProductSlideDraft[]
  imageUrl: string
  onChange: (next: ProductVariantDraft[]) => void
  onSelectSlide: (key: string) => Promise<void>
}

interface EyeDropperCtor {
  new (): { open: () => Promise<{ sRGBHex: string }> }
}

function getSlideThumbUrl(
  slide: ProductSlideDraft | undefined,
  imageUrl: string,
): string {
  if (!slide) return ''
  return slide.previewUrl || slide.existingUrl || (slide.role === 'main' ? imageUrl : '')
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase()
}

export function ProductVariantsSection({
  variants,
  slides,
  imageUrl,
  onChange,
  onSelectSlide,
}: ProductVariantsSectionProps) {
  const [canvasPickerIdx, setCanvasPickerIdx] = useState<number | null>(null)
  const canvasImgRef = useRef<HTMLImageElement | null>(null)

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
      await onSelectSlide(slide.key)
    }

    const EyeDropperApi = (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper
    if (typeof EyeDropperApi === 'function') {
      try {
        const dropper = new EyeDropperApi()
        const result = await dropper.open()
        if (result?.sRGBHex) {
          updateVariant(idx, { color: result.sRGBHex.toUpperCase() })
          return
        }
      } catch {
        return
      }
    }

    setCanvasPickerIdx(idx)
  }

  const handleCanvasImageClick = (e: React.MouseEvent<HTMLImageElement>, idx: number) => {
    const img = canvasImgRef.current
    if (!img || !img.naturalWidth || !img.naturalHeight) return
    const rect = img.getBoundingClientRect()
    const relX = (e.clientX - rect.left) / rect.width
    const relY = (e.clientY - rect.top) / rect.height
    const px = Math.max(0, Math.min(img.naturalWidth - 1, Math.floor(relX * img.naturalWidth)))
    const py = Math.max(0, Math.min(img.naturalHeight - 1, Math.floor(relY * img.naturalHeight)))

    try {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.drawImage(img, 0, 0)
      const data = ctx.getImageData(px, py, 1, 1).data
      updateVariant(idx, { color: rgbToHex(data[0], data[1], data[2]) })
      setCanvasPickerIdx(null)
    } catch {
      setCanvasPickerIdx(null)
    }
  }

  const pickerVariant = canvasPickerIdx !== null ? variants[canvasPickerIdx] : null
  const pickerImgUrl = pickerVariant
    ? getSlideThumbUrl(slides[pickerVariant.slideIndex], imageUrl)
    : ''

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
              <div
                key={variant.id}
                className="space-y-2 rounded-lg border border-[#E5E7EB] bg-white p-2.5"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[auto_1fr_92px_auto] sm:items-center">
                  {/* Color picker + Pipette */}
                  <div className="flex items-center gap-1.5">
                    <label
                      title="Ընտրել գույնը"
                      className="relative flex h-9 w-9 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-[#D1D5DB] shadow-2xs"
                      style={{ backgroundColor: variant.color }}
                    >
                      <input
                        type="color"
                        value={variant.color}
                        onChange={(e) => updateVariant(idx, { color: e.target.value.toUpperCase() })}
                        aria-label="Ընտրել գույնը"
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void handlePipetteClick(idx)}
                      title="Պիպետկա — վերցնել գույնը նկարից"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] text-[#334155] transition-colors hover:border-[#10B468] hover:bg-[#ECF9F2] hover:text-[#0E9F5A]"
                    >
                      <Pipette className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Label */}
                  <input
                    type="text"
                    value={variant.label}
                    onChange={(e) => updateVariant(idx, { label: e.target.value })}
                    placeholder="Օր․՝ Լիմոն, Ծովային, Կարմիր մրգեր"
                    maxLength={80}
                    className={`${ADMIN_INPUT_CLASS} h-9 py-1.5 text-xs`}
                  />

                  {/* Per-variant stock */}
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={variant.stock}
                      onChange={(e) => updateVariant(idx, { stock: e.target.value })}
                      placeholder="Քանակ"
                      aria-label="Տարբերակի մնացորդը"
                      className={`${ADMIN_INPUT_CLASS} h-9 py-1.5 pr-9 text-xs tabular-nums`}
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-[#94A3B8]">
                      հատ
                    </span>
                  </div>

                  {/* Remove */}
                  <button
                    type="button"
                    onClick={() => removeVariant(idx)}
                    aria-label="Ջնջել տարբերակը"
                    title="Ջնջել տարբերակը"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-[#94A3B8] transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Multi-slide selector for this color */}
                {slides.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-[#F1F5F9] pt-2">
                    <span className="mr-1 text-[10.5px] font-semibold text-[#64748B]">
                      Նկարներ ({variant.slideIndices.length})՝
                    </span>
                    {slides.map((s, sIdx) => {
                      const thumbSrc = getSlideThumbUrl(s, imageUrl)
                      const selected = variant.slideIndices.includes(sIdx)
                      return (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => toggleVariantSlide(idx, sIdx)}
                          title={
                            selected
                              ? `Հեռացնել Սլայդ ${sIdx + 1}-ը այս գույնից`
                              : `Կցել Սլայդ ${sIdx + 1}-ը այս գույնին`
                          }
                          className={`relative h-9 w-9 overflow-hidden rounded-md border bg-[#F8FAFC] transition-all ${
                            selected
                              ? 'border-[#10B468] ring-2 ring-[#10B468]/30'
                              : 'border-[#E5E7EB] opacity-50 hover:opacity-90'
                          }`}
                        >
                          {thumbSrc ? (
                            <img
                              src={thumbSrc}
                              alt={`Սլայդ ${sIdx + 1}`}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-[10px] font-bold text-[#94A3B8]">
                              {sIdx + 1}
                            </span>
                          )}
                          {selected && (
                            <span className="absolute right-0.5 top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-[3px] bg-[#10B468] text-white shadow-xs">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-lg bg-[#ECF9F2] px-3 py-1.5 text-[11px] font-semibold text-[#0E9F5A]">
            <span>Ընդհանուր պահեստի մնացորդը հաշվարկվում է ըստ տարբերակների</span>
            <span className="tabular-nums font-extrabold">{totalVariantStock} հատ</span>
          </div>
        </>
      )}

      {canvasPickerIdx !== null && pickerImgUrl && (
        <div className="rounded-xl border border-[#10B468]/40 bg-white p-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-[#1A2433]">
              Սեղմեք նկարի ցանկացած կետի վրա՝ գույնը վերցնելու համար
            </span>
            <button
              type="button"
              onClick={() => setCanvasPickerIdx(null)}
              className="flex h-6 w-6 items-center justify-center rounded-md text-[#64748B] hover:bg-[#F1F5F9]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex justify-center">
            <img
              ref={canvasImgRef}
              src={pickerImgUrl}
              crossOrigin="anonymous"
              alt="Ընտրել գույնը նկարից"
              onClick={(e) => handleCanvasImageClick(e, canvasPickerIdx)}
              className="max-h-56 cursor-crosshair rounded-lg border border-[#E5E7EB] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  )
}

