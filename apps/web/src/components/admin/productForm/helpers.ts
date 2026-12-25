import { buildMediaUrl, getProductImageUrl } from '~/lib/media'
import type { AdminProduct } from '~/services/adminApi'
import type { ProductBadgeType } from '~/types/shop'
import { parsePackMeasure } from '~/utils/format'

const HY_TO_LAT: Record<string, string> = {
  ա: 'a', բ: 'b', գ: 'g', դ: 'd', ե: 'e', զ: 'z', է: 'e', ը: 'y', թ: 't',
  ժ: 'zh', ի: 'i', լ: 'l', խ: 'kh', ծ: 'ts', կ: 'k', հ: 'h', ձ: 'dz', ղ: 'gh',
  ճ: 'ch', մ: 'm', յ: 'y', ն: 'n', շ: 'sh', ո: 'o', չ: 'ch', պ: 'p', ջ: 'j',
  ռ: 'r', ս: 's', վ: 'v', տ: 't', ր: 'r', ց: 'ts', ւ: 'u', փ: 'p', ք: 'q',
  օ: 'o', ֆ: 'f', և: 'ev',
}

export interface ProductSlideDraft {
  key: string
  role: 'main' | 'gallery'
  fileId?: number
  existingUrl: string
  newFile: File | null
  previewUrl: string | null
  originalFile?: File | null
  originalPreviewUrl?: string | null
  dirty: boolean
}

export function slugifyArmenian(input: string): string {
  const lower = input.toLowerCase().trim()
  let out = ''
  for (const ch of lower) {
    if (HY_TO_LAT[ch]) {
      out += HY_TO_LAT[ch]
    } else if (/[a-z0-9]/.test(ch)) {
      out += ch
    } else if (/\s|-|_/.test(ch)) {
      out += '-'
    }
  }
  return out.replace(/-+/g, '-').replace(/^-|-$/g, '')
}

export const BADGE_OPTIONS: Array<{
  value: '' | ProductBadgeType
  label: string
  defaultText: string
}> = [
  { value: '', label: 'Չկա', defaultText: '' },
  { value: 'hot', label: 'Թեժ', defaultText: 'Թեժ' },
  { value: 'new', label: 'Նոր', defaultText: 'Նոր' },
  { value: 'sale', label: 'Զեղչ', defaultText: 'Զեղչ' },
  { value: 'best', label: 'Լավագույն', defaultText: 'Լավագույն' },
]

export function toDatetimeLocalInput(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function addHoursAsLocalInput(hours: number): string {
  return toDatetimeLocalInput(new Date(Date.now() + hours * 3600_000).toISOString())
}

export function createEmptyMainSlide(): ProductSlideDraft {
  return {
    key: 'main',
    role: 'main',
    existingUrl: '',
    newFile: null,
    previewUrl: null,
    dirty: false,
  }
}

export function validateVariantSizePricing(
  variants: Array<{ label: string; price?: string; unit?: string }>,
  baseUnit: string,
): string | null {
  if (!Array.isArray(variants) || variants.length === 0) return null
  const cleanBaseUnit = String(baseUnit || '').trim()
  const baseMeasure = parsePackMeasure(cleanBaseUnit)
  const sameMeasure = (a: { value: number; unitGroup: string }, b: { value: number; unitGroup: string }) =>
    a.value > 0 && b.value > 0 && a.unitGroup === b.unitGroup && Math.abs(a.value - b.value) <= 1e-6

  const distinctMeasures = new Set<string>()
  for (const v of variants) {
    const m = parsePackMeasure(v.unit?.trim() || v.label || '')
    if (m.value > 0 && m.unitGroup !== 'other') {
      distinctMeasures.add(`${m.unitGroup}:${Math.round(m.value * 1000)}`)
    }
  }
  const hasMultipleVariantMeasures = distinctMeasures.size >= 2

  for (const v of variants) {
    const label = v.label.trim()
    const rawPrice = v.price?.trim() ?? ''
    const parsedPrice = rawPrice ? Number(rawPrice) : NaN
    const hasOwnPrice = Number.isInteger(parsedPrice) && parsedPrice > 0
    const cleanVarUnit = v.unit?.trim() ?? ''

    if (cleanVarUnit) {
      const varUnitMeasure = parsePackMeasure(cleanVarUnit)
      const unitDiffers =
        cleanBaseUnit &&
        cleanVarUnit.toLowerCase() !== cleanBaseUnit.toLowerCase() &&
        !sameMeasure(varUnitMeasure, baseMeasure)
      if (unitDiffers && !hasOwnPrice) {
        return `«${label}» տարբերակի միավորը տարբերվում է հիմնականից՝ պարտադիր լրացրեք տարբերակի գինը`
      }
    }

    const labelMeasure = parsePackMeasure(label)
    if (labelMeasure.value > 0 && labelMeasure.unitGroup !== 'other') {
      const differsFromBase =
        baseMeasure.value > 0 &&
        baseMeasure.unitGroup !== 'other' &&
        !sameMeasure(labelMeasure, baseMeasure)
      if (differsFromBase || (hasMultipleVariantMeasures && baseMeasure.value === 0)) {
        if (!hasOwnPrice || !cleanVarUnit) {
          return `«${label}» տարբերակն ունի այլ չափ/քաշ՝ պարտադիր լրացրեք տարբերակի գինը և միավորը`
        }
      }
    }
  }
  return null
}

export function buildInitialProductSlides(product: AdminProduct): ProductSlideDraft[] {
  const mainFile = product.files?.find((f) => f.name_used === 'product_img')
  const mainUrl = getProductImageUrl(product.files, 'large') || product.image || ''
  const galleryFiles = (product.files || [])
    .filter((f) => f.name_used === 'product_gallery')
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))

  return [
    {
      key: 'main',
      role: 'main',
      fileId: mainFile?.id,
      existingUrl: mainUrl,
      newFile: null,
      previewUrl: null,
      dirty: false,
    },
    ...galleryFiles.map((f, idx) => ({
      key: `gallery-${f.id ?? idx}`,
      role: 'gallery' as const,
      fileId: f.id,
      existingUrl: buildMediaUrl('products', f, 'large') || '',
      newFile: null,
      previewUrl: null,
      dirty: false,
    })),
  ]
}
