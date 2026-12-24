import { createServerFn } from '@tanstack/react-start'
import type { ProductFilter } from '~/types/shop'
import { loadShopProducts } from './product/catalogApi'
import { fetchHomeProducts, loadHomeData } from './product/homeApi'
import { loadProductDetail } from './product/productDetailApi'
import { loadRootLayoutData } from './product/siteApi'

export { clearClientPageCache, invalidateStorefrontCaches } from './product/cache'
export type { PaginatedProductsResult } from './product/types'
export {
  fetchCategories,
  fetchDealsOfTheDay,
  fetchHeroSlides,
  fetchHomeProducts,
  fetchPromoBanners,
  loadHomeData,
} from './product/homeApi'
export {
  filterProducts,
  filterProductsPage,
  loadShopProducts,
} from './product/catalogApi'
export {
  fetchProductById,
  fetchProductsByIds,
  loadProductDetail,
} from './product/productDetailApi'
export {
  fetchAboutSettings,
  fetchContact,
  fetchFaqs,
  fetchSiteSettings,
  loadRootLayoutData,
} from './product/siteApi'

export const getRootLayoutDataFn = createServerFn({ method: 'GET' }).handler(() =>
  loadRootLayoutData(),
)

export const getHomeDataFn = createServerFn({ method: 'GET' }).handler(() =>
  loadHomeData(),
)

export const getCatalogProductsFn = createServerFn({ method: 'GET' }).handler(async () => ({
  products: await fetchHomeProducts(),
}))

export const getShopProductsFn = createServerFn({ method: 'GET' })
  .validator((input?: ProductFilter) => input ?? {})
  .handler(({ data }) => loadShopProducts(data))

export const getProductDetailFn = createServerFn({ method: 'GET' })
  .validator((input: { id: string }) => input)
  .handler(({ data }) => loadProductDetail(data.id))
