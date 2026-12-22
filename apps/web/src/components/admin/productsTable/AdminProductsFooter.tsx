import type { RefObject } from 'react'
import { Loader2 } from 'lucide-react'
import { AdminPagination } from '~/components/admin/AdminUi'

interface AdminProductsFooterProps {
  infiniteScroll: boolean
  hasMore: boolean
  loadingMore: boolean
  onLoadMore?: () => void
  sentinelRef: RefObject<HTMLDivElement | null>
  loadedCount: number
  resolvedTotal: number
  safePage: number
  totalPages: number
  onPageChange?: (page: number) => void
}

export function AdminProductsFooter({
  infiniteScroll,
  hasMore,
  loadingMore,
  onLoadMore,
  sentinelRef,
  loadedCount,
  resolvedTotal,
  safePage,
  totalPages,
  onPageChange,
}: AdminProductsFooterProps) {
  if (infiniteScroll) {
    return (
      <div className="border-t border-[#F1F5F9] px-6 py-3.5">
        {hasMore && <div ref={sentinelRef} aria-hidden="true" className="h-1 w-full" />}
        <div className="flex items-center justify-between gap-3 text-xs text-[#64748B]">
          <span>
            Ցուցադրված է <strong className="text-[#1A2433]">{loadedCount}</strong> /{' '}
            {resolvedTotal} ապրանք
          </span>
          {loadingMore ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0E9F5A]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Բեռնվում է...</span>
            </span>
          ) : hasMore && onLoadMore ? (
            <button
              type="button"
              onClick={onLoadMore}
              className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1 font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC]"
            >
              Բեռնել ավելին
            </button>
          ) : null}
        </div>
      </div>
    )
  }

  if (!onPageChange) return null

  return (
    <AdminPagination
      page={safePage}
      totalPages={totalPages}
      onPageChange={onPageChange}
    />
  )
}
