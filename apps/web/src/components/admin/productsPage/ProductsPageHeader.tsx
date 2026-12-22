import { Plus, Search } from 'lucide-react'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import { SEARCH_MAX_LENGTH } from '~/utils/searchValidation'

interface ProductsPageHeaderProps {
  total: number
  searchQuery: string
  searchError: string | null
  onSearchChange: (nextQuery: string) => void
  onSearchSanitizeChange: (raw: string, onValid: (val: string) => void) => void
  onSearchSanitizeBlur: (raw: string, onValid: (val: string) => void) => void
  onAddProduct: () => void
}

export function ProductsPageHeader({
  total,
  searchQuery,
  searchError,
  onSearchChange,
  onSearchSanitizeChange,
  onSearchSanitizeBlur,
  onAddProduct,
}: ProductsPageHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] px-6 py-4">
      <div className="flex items-center gap-2.5">
        <h2 className="text-base font-extrabold text-[#1E293B]">Ապրանքների ցանկ</h2>
        <span className="rounded-lg bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-bold text-[#475569]">
          {total}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <input
            id="admin-products-search"
            name="q"
            type="text"
            maxLength={SEARCH_MAX_LENGTH}
            aria-label="Փնտրել ապրանքներ"
            aria-invalid={Boolean(searchError)}
            value={searchQuery}
            onBlur={() => onSearchSanitizeBlur(searchQuery, onSearchChange)}
            onChange={(e) => onSearchSanitizeChange(e.target.value, onSearchChange)}
            placeholder="Փնտրել..."
            className={`w-44 rounded-lg border bg-[#F8FAFC] py-2 pr-3 pl-8 text-xs text-[#1E293B] outline-none transition-colors focus:bg-white sm:w-56 ${
              searchError
                ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/15'
                : 'border-[#E2E8F0] focus:border-[#10B468]'
            }`}
          />
          <SearchValidationAlert message={searchError} className="w-max max-w-xs" />
        </div>

        <button
          type="button"
          onClick={onAddProduct}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#1FD37F] to-[#0E9F5A] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_16px_-4px_rgba(16,185,129,0.45)] transition-all hover:brightness-105"
        >
          <Plus className="h-4 w-4" />
          <span>Ավելացնել</span>
        </button>
      </div>
    </div>
  )
}
