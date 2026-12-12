import { memo, useCallback, useEffect, useMemo, useRef } from 'react'
import { useRouter, useRouterState } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { scrollPageToTop } from '~/lib/smoothScroll'

interface ShopPaginationProps {
  page: number
  totalPages: number
  total: number
  limit: number
  onPageChange: (page: number) => void
}

function buildPageList(current: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }

  const pages: Array<number | 'ellipsis'> = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(totalPages - 1, current + 1)

  if (start > 2) pages.push('ellipsis')
  for (let p = start; p <= end; p++) {
    pages.push(p)
  }
  if (end < totalPages - 1) pages.push('ellipsis')
  pages.push(totalPages)

  return pages
}

export const ShopPagination = memo(function ShopPagination({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
}: ShopPaginationProps) {
  const router = useRouter()
  const currentSearch = useRouterState({
    select: (s) => s.location.search as Record<string, unknown>,
  })
  const safePage = Math.min(Math.max(1, page), Math.max(1, totalPages))
  const pages = useMemo(() => buildPageList(safePage, totalPages), [safePage, totalPages])

  const prefetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancelPrefetch = useCallback(() => {
    if (prefetchTimerRef.current !== null) {
      clearTimeout(prefetchTimerRef.current)
      prefetchTimerRef.current = null
    }
  }, [])

  useEffect(() => cancelPrefetch, [cancelPrefetch])

  const prefetchPage = useCallback(
    (targetPage: number, immediate = false) => {
      if (targetPage < 1 || targetPage > totalPages || targetPage === safePage) return
      const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      if (conn?.saveData) return
      cancelPrefetch()
      const trigger = () => {
        prefetchTimerRef.current = null
        void router
          .preloadRoute({
            to: '/shop',
            search: {
              ...currentSearch,
              page: targetPage > 1 ? targetPage : undefined,
            },
          })
          .catch(() => {})
      }
      if (immediate) {
        trigger()
      } else {
        prefetchTimerRef.current = setTimeout(trigger, 140)
      }
    },
    [router, currentSearch, safePage, totalPages, cancelPrefetch],
  )

  if (totalPages <= 1) return null

  const from = total > 0 ? (safePage - 1) * limit + 1 : 0
  const to = Math.min(total, safePage * limit)

  const handleSelect = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === safePage) return
    onPageChange(nextPage)
    scrollPageToTop()
  }

  return (
    <nav
      aria-label="Էջավորում"
      className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#ECECEC] bg-white px-4 py-3.5 sm:flex-row sm:px-5"
    >
      <p className="text-xs font-medium text-[#47525A]">
        Ցուցադրված է{' '}
        <span className="font-bold text-[#253D4E]">
          {from}–{to}
        </span>{' '}
        / <span className="font-bold text-[#253D4E]">{total}</span> ապրանքից
      </p>

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => handleSelect(safePage - 1)}
          onMouseEnter={() => prefetchPage(safePage - 1)}
          onMouseLeave={cancelPrefetch}
          disabled={safePage <= 1}
          aria-label="Նախորդ էջ"
          className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#253D4E] transition-colors hover:border-[#BCE3C9] hover:bg-[#F3FBF7] hover:text-[#0E9F5A] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Նախորդ</span>
        </button>

        {pages.map((item, idx) =>
          item === 'ellipsis' ? (
            <span
              key={`ellipsis-${idx}`}
              className="inline-flex h-9 w-8 items-center justify-center text-xs font-semibold text-[#47525A]"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => handleSelect(item)}
              onMouseEnter={() => prefetchPage(item)}
              onMouseLeave={cancelPrefetch}
              onFocus={() => prefetchPage(item, true)}
              aria-current={item === safePage ? 'page' : undefined}
              className={`inline-flex h-9 min-w-[36px] items-center justify-center rounded-xl px-2.5 text-xs font-bold transition-colors ${
                item === safePage
                  ? 'bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] text-white shadow-sm'
                  : 'border border-[#E5E7EB] bg-white text-[#253D4E] hover:border-[#BCE3C9] hover:bg-[#F3FBF7] hover:text-[#0E9F5A]'
              }`}
            >
              {item}
            </button>
          ),
        )}

        <button
          type="button"
          onClick={() => handleSelect(safePage + 1)}
          onMouseEnter={() => prefetchPage(safePage + 1)}
          onMouseLeave={cancelPrefetch}
          disabled={safePage >= totalPages}
          aria-label="Հաջորդ էջ"
          className="inline-flex h-9 items-center gap-1 rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-[#253D4E] transition-colors hover:border-[#BCE3C9] hover:bg-[#F3FBF7] hover:text-[#0E9F5A] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span className="hidden sm:inline">Հաջորդ</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  )
})
