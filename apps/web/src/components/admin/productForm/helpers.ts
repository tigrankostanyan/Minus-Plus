import { buildMediaUrl, getProductImageUrl } from '~/lib/media'
import type { AdminProduct } from '~/services/adminApi'
import type { ProductBadgeType } from '~/types/shop'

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
