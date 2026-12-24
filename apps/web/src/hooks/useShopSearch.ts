import { useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import type { SortOption } from '~/types/shop'

export function useShopSearch() {
  const navigate = useNavigate({ from: '/shop' })

  return useMemo(
    () => ({
      setPage: (page: number) =>
        navigate({
          search: (prev) => ({ ...prev, page: page > 1 ? page : undefined }),
        }),

      setSort: (sort: SortOption) =>
        navigate({ search: (prev) => ({ ...prev, sort, page: undefined }) }),

      applyPriceAndTags: (maxPrice: number | undefined, tags: string[]) =>
        navigate({
          search: (prev) => ({
            ...prev,
            maxPrice,
            tags: tags.length ? tags.join(',') : undefined,
            page: undefined,
          }),
        }),

      removeCategory: () =>
        navigate({
          search: (prev) => ({
            ...prev,
            category: undefined,
            subcategory: undefined,
            page: undefined,
          }),
        }),

      removeSubcategory: () =>
        navigate({
          search: (prev) => ({ ...prev, subcategory: undefined, page: undefined }),
        }),

      removeQuery: () =>
        navigate({ search: (prev) => ({ ...prev, q: undefined, page: undefined }) }),

      removeTab: () =>
        navigate({ search: (prev) => ({ ...prev, tab: undefined, page: undefined }) }),

      toggleDeals: () =>
        navigate({
          search: (prev) => ({
            ...prev,
            tab: prev.tab === 'deals' ? undefined : 'deals',
            page: undefined,
          }),
        }),

      removeMaxPrice: () =>
        navigate({
          search: (prev) => ({ ...prev, maxPrice: undefined, page: undefined }),
        }),

      removeTag: (tag: string) =>
        navigate({
          search: (prev) => {
            const remaining = (prev.tags ?? '')
              .split(',')
              .filter((t) => Boolean(t) && t !== tag)
            return {
              ...prev,
              tags: remaining.length ? remaining.join(',') : undefined,
              page: undefined,
            }
          },
        }),

      // Clearing extra filters keeps the chosen section/subsection.
      resetFilters: () =>
        navigate({
          search: (prev) => ({
            ...(prev.category ? { category: prev.category } : {}),
            ...(prev.category && prev.subcategory ? { subcategory: prev.subcategory } : {}),
          }),
        }),

      // Explicit, separate way to leave the section ("Ամբողջ տեսականին").
      showAll: () => navigate({ search: {} }),
    }),
    [navigate],
  )
}
