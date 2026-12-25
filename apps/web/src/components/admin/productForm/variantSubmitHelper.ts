import type { ProductVariantDraft } from './ProductVariantsSection'

export interface SerializedSubmitVariant {
  id: string
  label: string
  color: string
  stock: number
  slideIndex: number
  slideIndices: number[]
  image?: string
  sku?: string
  name?: string
  price?: number
  oldPrice?: number
  costPrice?: number
  unit?: string
  description?: string
}

export function serializeVariantsForSubmit(
  variants: ProductVariantDraft[],
  numericBasePrice: number,
  finalBasePrice: number,
): { ok: true; variants: SerializedSubmitVariant[] } | { ok: false; message: string } {
  const out: SerializedSubmitVariant[] = []
  for (const v of variants) {
    const label = v.label.trim()
    if (!label) {
      return { ok: false, message: 'Լրացրեք բոլոր գույնի տարբերակների անվանումները' }
    }
    const vStock = Number(v.stock)
    if (!Number.isInteger(vStock) || vStock < 0) {
      return { ok: false, message: `«${label}» տարբերակի մնացորդը պետք է լինի 0 կամ դրական ամբողջ թիվ` }
    }
    const vDiscount = v.discountPercent?.trim() ? Number(v.discountPercent) : 0
    if (v.discountPercent?.trim() && (!Number.isFinite(vDiscount) || vDiscount < 0 || vDiscount >= 100)) {
      return { ok: false, message: `«${label}» տարբերակի զեղչը պետք է լինի 0-ից 99%` }
    }
    const hasOwnBasePrice = Boolean(v.price?.trim())
    const vBasePrice = hasOwnBasePrice ? Number(v.price) : numericBasePrice
    if (hasOwnBasePrice && (!Number.isFinite(vBasePrice) || vBasePrice <= 0)) {
      return { ok: false, message: `«${label}» տարբերակի գինը անվավեր է` }
    }
    const vFinalPrice =
      hasOwnBasePrice || vDiscount > 0
        ? vDiscount > 0
          ? Math.round(vBasePrice * (1 - vDiscount / 100))
          : Math.round(vBasePrice)
        : undefined
    const vFinalOldPrice = vDiscount > 0 ? Math.round(vBasePrice) : undefined
    let vCostPrice: number | undefined
    if (v.costPrice?.trim()) {
      const parsedVCost = Number(v.costPrice)
      if (!Number.isFinite(parsedVCost) || parsedVCost <= 0) {
        return { ok: false, message: `«${label}» տարբերակի ինքնարժեքը անվավեր է` }
      }
      vCostPrice = Math.round(parsedVCost)
      const effectiveVPrice = vFinalPrice ?? finalBasePrice
      if (effectiveVPrice < vCostPrice) {
        return {
          ok: false,
          message: `«${label}» տարբերակի գինը (${effectiveVPrice} ֏) չի կարող ցածր լինել ինքնարժեքից (${vCostPrice} ֏)`,
        }
      }
    }
    const slideIndices =
      Array.isArray(v.slideIndices) && v.slideIndices.length > 0 ? v.slideIndices : [v.slideIndex]
    out.push({
      id: v.id,
      label,
      color: v.color.toUpperCase(),
      stock: vStock,
      slideIndex: slideIndices[0] ?? 0,
      slideIndices,
      ...(v.image ? { image: v.image } : {}),
      ...(v.sku?.trim() ? { sku: v.sku.trim() } : {}),
      ...(v.name?.trim() ? { name: v.name.trim() } : {}),
      ...(vFinalPrice !== undefined ? { price: vFinalPrice } : {}),
      ...(vFinalOldPrice !== undefined ? { oldPrice: vFinalOldPrice } : {}),
      ...(vCostPrice !== undefined ? { costPrice: vCostPrice } : {}),
      ...(v.unit?.trim() ? { unit: v.unit.trim() } : {}),
      ...(v.description?.trim() ? { description: v.description } : {}),
    })
  }
  return { ok: true, variants: out }
}
