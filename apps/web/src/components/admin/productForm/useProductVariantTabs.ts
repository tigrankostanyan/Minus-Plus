import { useEffect, useState } from 'react'
import type { ProductSlideDraft } from './helpers'
import type { ProductVariantDraft } from './ProductVariantsSection'
import type { ProductEditorTab } from './ProductVariantTabBar'

const DEFAULT_VARIANT_COLORS = ['#2563EB', '#FACC15', '#F97316', '#16A34A', '#DC2626', '#9333EA']

export function getSlideThumbUrl(slide: ProductSlideDraft | undefined, imageUrl: string): string {
  if (!slide) return ''
  return slide.previewUrl || slide.existingUrl || (slide.role === 'main' ? imageUrl : '')
}

interface UseProductVariantTabsArgs {
  open: boolean
  productId?: string
  variants: ProductVariantDraft[]
  slides: ProductSlideDraft[]
  imageUrl: string
  onVariantsChange: (next: ProductVariantDraft[]) => void
  onStockChange: (stock: string) => void
  onSelectSlide: (key: string) => Promise<void>
}

export function useProductVariantTabs({
  open,
  productId,
  variants,
  slides,
  imageUrl,
  onVariantsChange,
  onStockChange,
  onSelectSlide,
}: UseProductVariantTabsArgs) {
  const [activeTab, setActiveTab] = useState<ProductEditorTab>('base')

  useEffect(() => {
    if (open) setActiveTab('base')
  }, [open, productId])

  useEffect(() => {
    if (typeof activeTab === 'number' && activeTab >= variants.length) {
      setActiveTab('base')
    }
  }, [activeTab, variants.length])

  const setVariantsAndStock = (next: ProductVariantDraft[]) => {
    onVariantsChange(next)
    if (next.length > 0) {
      const total = next.reduce(
        (sum, v) => sum + Math.max(0, Math.trunc(Number(v.stock) || 0)),
        0,
      )
      onStockChange(String(total))
    }
  }

  const handleSelectTab = (tab: ProductEditorTab) => {
    setActiveTab(tab)
    if (typeof tab === 'number') {
      const v = variants[tab]
      const slide = v ? slides[v.slideIndex] : undefined
      if (slide) void onSelectSlide(slide.key)
    }
  }

  const handleAddVariant = () => {
    const used = new Set(variants.flatMap((v) => v.slideIndices))
    let nextSlideIdx = 0
    for (let i = 0; i < slides.length; i++) {
      if (!used.has(i)) {
        nextSlideIdx = i
        break
      }
    }
    const clampedIdx = Math.min(nextSlideIdx, Math.max(0, slides.length - 1))
    const next: ProductVariantDraft = {
      id: `v-${Date.now().toString(36).slice(-4)}-${variants.length + 1}`,
      label: '',
      color: DEFAULT_VARIANT_COLORS[variants.length % DEFAULT_VARIANT_COLORS.length],
      stock: '10',
      slideIndex: clampedIdx,
      slideIndices: [clampedIdx],
    }
    const updated = [...variants, next]
    setVariantsAndStock(updated)
    handleSelectTab(updated.length - 1)
  }

  const handleCreateFromAllSlides = () => {
    const created: ProductVariantDraft[] = slides.map((s, idx) => ({
      id: `v-${Date.now().toString(36).slice(-4)}-${idx + 1}`,
      label: '',
      color: DEFAULT_VARIANT_COLORS[idx % DEFAULT_VARIANT_COLORS.length],
      stock: '10',
      slideIndex: idx,
      slideIndices: [idx],
      image: getSlideThumbUrl(s, imageUrl) || undefined,
    }))
    setVariantsAndStock(created)
    if (created.length > 0) handleSelectTab(0)
  }

  const handleUpdateActive = (patch: Partial<ProductVariantDraft>) => {
    if (typeof activeTab !== 'number') return
    setVariantsAndStock(variants.map((v, i) => (i === activeTab ? { ...v, ...patch } : v)))
  }

  const handleApplyToAll = (patch: Partial<ProductVariantDraft>) => {
    setVariantsAndStock(variants.map((v) => ({ ...v, ...patch })))
  }

  const handleToggleSlide = (slideIdx: number) => {
    if (typeof activeTab !== 'number') return
    const activeVariant = variants[activeTab]
    if (!activeVariant) return
    const has = activeVariant.slideIndices.includes(slideIdx)
    let nextIndices: number[]
    if (has) {
      if (activeVariant.slideIndices.length <= 1) return
      nextIndices = activeVariant.slideIndices.filter((n) => n !== slideIdx)
    } else {
      nextIndices = [...activeVariant.slideIndices, slideIdx].sort((a, b) => a - b)
    }
    handleUpdateActive({ slideIndices: nextIndices, slideIndex: nextIndices[0] ?? 0 })
    const slide = slides[slideIdx]
    if (slide) void onSelectSlide(slide.key)
  }

  const handleRemoveActive = () => {
    if (typeof activeTab !== 'number') return
    const next = variants.filter((_, i) => i !== activeTab)
    setVariantsAndStock(next)
    setActiveTab(next.length > 0 ? Math.max(0, activeTab - 1) : 'base')
  }

  const handleRemoveSlideRemap = (removedIdx: number) => {
    if (removedIdx <= 0 || variants.length === 0) return
    const nextMaxIdx = Math.max(0, slides.length - 2)
    const remapped = variants.map((v) => {
      const nextIndices = Array.from(
        new Set(
          v.slideIndices
            .filter((i) => i !== removedIdx)
            .map((i) => (i > removedIdx ? i - 1 : i))
            .map((i) => Math.min(i, nextMaxIdx)),
        ),
      )
      const safe = nextIndices.length > 0 ? nextIndices : [0]
      return { ...v, slideIndices: safe, slideIndex: safe[0] }
    })
    onVariantsChange(remapped)
  }

  return {
    activeTab,
    activeVariant: typeof activeTab === 'number' ? variants[activeTab] : undefined,
    handleSelectTab,
    handleAddVariant,
    handleCreateFromAllSlides,
    handleUpdateActive,
    handleApplyToAll,
    handleToggleSlide,
    handleRemoveActive,
    handleRemoveSlideRemap,
  }
}
