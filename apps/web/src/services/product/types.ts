import type { Product } from '~/types/shop'

export interface ApiGetSuccess<T> {
  ok: true
  data: T
}

export interface ApiGetFailure {
  ok: false
  status: number | null
  aborted: boolean
}

export type ApiGetResult<T> = ApiGetSuccess<T> | ApiGetFailure

export interface PaginatedProductsResult {
  products: Product[]
  total: number
  page: number
  limit: number
  totalPages: number
  error?: boolean
  aborted?: boolean
}

export interface ProductDetailResult {
  product: Product | null
  related: Product[]
  error: boolean
  aborted?: boolean
}
