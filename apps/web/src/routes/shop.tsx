import { createFileRoute } from '@tanstack/react-router'
import { ShopPageView } from '~/components/shop/ShopPageView'
import { PRICE_FILTER_MAX, PRICE_FILTER_MIN } from '~/constants/shop'
import { loadShopProducts } from '~/services/productService'
import { buildCanonicalUrl } from '~/utils/canonical'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'
import { normalizeSearchQuery } from '~/utils/searchValidation'
import type { CategorySlug, SortOption } from '~/types/shop'

const SHOP_PAGE_SIZE = 36

export interface ShopSearchParams {
  category?: CategorySlug
  subcategory?: string
  q?: string
  maxPrice?: number
  tags?: string
  tab?: 'all' | 'featured' | 'popular' | 'new' | 'deals'
  sort?: SortOption
  page?: number
}

const CATEGORY_SLUG_RE = /^[a-z0-9-]+$/i
const VALID_TABS = new Set<NonNullable<ShopSearchParams['tab']>>([
  'all',
  'featured',
  'popular',
  'new',
  'deals',
])
const VALID_SORTS = new Set<SortOption>(['popular', 'price-asc', 'price-desc'])

export const Route = createFileRoute('/shop')({
  staleTime: 0,
  validateSearch: (search: Record<string, unknown>): ShopSearchParams => {
    const rawCat =
      typeof search.category === 'string' ? search.category.trim().toLowerCase() : undefined
    const rawTab = typeof search.tab === 'string' ? (search.tab as NonNullable<ShopSearchParams['tab']>) : undefined
    const rawSort = typeof search.sort === 'string' ? (search.sort as SortOption) : undefined
    const rawMaxPrice = search.maxPrice !== undefined ? Number(search.maxPrice) : undefined
    const rawPage = search.page !== undefined ? parseInt(String(search.page), 10) : undefined

    return {
      category: rawCat && CATEGORY_SLUG_RE.test(rawCat) ? rawCat : undefined,
      subcategory: typeof search.subcategory === 'string' && search.subcategory.trim() ? search.subcategory.trim() : undefined,
      q: typeof search.q === 'string' ? normalizeSearchQuery(search.q) || undefined : undefined,
      maxPrice:
        rawMaxPrice !== undefined && Number.isFinite(rawMaxPrice) && rawMaxPrice >= PRICE_FILTER_MIN
          ? Math.min(PRICE_FILTER_MAX, Math.round(rawMaxPrice))
          : undefined,
      tags: typeof search.tags === 'string' && search.tags.trim() ? search.tags.trim() : undefined,
      tab: rawTab && VALID_TABS.has(rawTab) ? rawTab : undefined,
      sort: rawSort && VALID_SORTS.has(rawSort) ? rawSort : undefined,
      page: rawPage !== undefined && Number.isFinite(rawPage) && rawPage > 1 ? rawPage : undefined,
    }
  },
  loaderDeps: ({ search }) => search,
  loader: ({ deps, abortController }) =>
    loadShopProducts(
      {
        category: deps.category,
        subcategory: deps.subcategory,
        query: deps.q,
        maxPrice: deps.maxPrice,
        tags: deps.tags ? deps.tags.split(',').filter(Boolean) : undefined,
        tab: deps.tab,
        sort: deps.sort,
        page: deps.page ?? 1,
        limit: SHOP_PAGE_SIZE,
      },
      abortController.signal,
    ),
  head: ({ loaderData, match }) => {
    const category = match.search?.category
    const onlyCategory =
      category &&
      !match.search.subcategory &&
      !match.search.q &&
      !match.search.maxPrice &&
      !match.search.tags &&
      !match.search.tab &&
      !match.search.sort &&
      !match.search.page
    const canonicalPath = onlyCategory ? `/shop?category=${encodeURIComponent(category)}` : '/shop'
    const firstImg = loaderData?.products?.[0]?.image
    const lcpImage = firstImg ? optimizeImageUrl(firstImg, IMAGE_WIDTHS.card) : undefined
    return {
      links: [
        { rel: 'canonical', href: buildCanonicalUrl(canonicalPath) },
        ...(lcpImage
          ? [
              {
                rel: 'preload',
                as: 'image',
                href: lcpImage,
                fetchPriority: 'high' as const,
              },
            ]
          : []),
      ],
      meta: [
        { title: 'Խանութի տեսականին | Plus-Minus' },
        { property: 'og:title', content: 'Խանութի տեսականին | Plus-Minus' },
        {
          name: 'description',
          content: `Դիտեք և պատվիրեք ${loaderData?.total ?? loaderData?.products.length ?? 21} տեսակի թարմ հայկական մթերքներ, կաթնամթերք, միրգ, բանջարեղեն և նպարեղեն Plus-Minus առցանց սուպերմարկետում։`,
        },
      ],
    }
  },
  component: ShopPage,
})

function ShopPage() {
  const search = Route.useSearch()
  const data = Route.useLoaderData()
  return <ShopPageView search={search} {...data} />
}
