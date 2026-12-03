import type { SortOption } from '~/types/shop'

export const PRICE_FILTER_MIN = 400
export const PRICE_FILTER_MAX = 50000

export const ATTRIBUTE_OPTIONS = [
  { key: 'հայկական', label: 'Հայկական արտադրություն' },
  { key: 'օրգանական', label: 'Օրգանական մթերք' },
  { key: 'առանց-շաքարի', label: 'Առանց շաքարի' },
] as const

export const TAG_LABELS: Record<string, string> = Object.fromEntries(
  ATTRIBUTE_OPTIONS.map((opt) => [opt.key, opt.label]),
)

export const TAB_LABELS: Record<string, string> = {
  featured: 'Ընտրված',
  popular: 'Թոփ ապրանքներ',
  new: 'Նոր ավելացված',
  deals: 'Զեղչեր և ակցիաներ',
}

export const TAB_TITLES: Record<string, string> = {
  popular: 'Թոփ և պահանջված ապրանքներ',
  featured: 'Ընտրված տեսականի',
  new: 'Նոր ավելացված ապրանքներ',
  deals: 'Զեղչեր և հատուկ ակցիաներ',
}

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'popular', label: 'Ըստ պահանջարկի' },
  { value: 'price-asc', label: 'Գին՝ ցածրից բարձր' },
  { value: 'price-desc', label: 'Գին՝ բարձրից ցածր' },
]
