import { Search } from 'lucide-react'
import type { CustomersTab } from '~/components/admin/customersPage/useAdminCustomersPage'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import { SEARCH_MAX_LENGTH } from '~/utils/searchValidation'

interface CustomersHeaderProps {
  tab: CustomersTab
  customersTotal: number
  subscribersTotal: number
  searchQuery: string
  searchError: string | null
  onTabChange: (tab: CustomersTab) => void
  onSearchChange: (raw: string) => void
  onSearchBlur: () => void
}

export function CustomersHeader({
  tab,
  customersTotal,
  subscribersTotal,
  searchQuery,
  searchError,
  onTabChange,
  onSearchChange,
  onSearchBlur,
}: CustomersHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1F5F9] px-6 pt-4">
      <div className="flex items-center gap-5">
        <button
          type="button"
          onClick={() => onTabChange('buyers')}
          className={`border-b-2 pb-3.5 text-xs font-semibold transition-colors ${
            tab === 'buyers'
              ? 'border-[#10B468] font-bold text-[#1A2433]'
              : 'border-transparent text-[#64748B] hover:text-[#1A2433]'
          }`}
        >
          Գնորդներ ({customersTotal})
        </button>
        <button
          type="button"
          onClick={() => onTabChange('subscribers')}
          className={`border-b-2 pb-3.5 text-xs font-semibold transition-colors ${
            tab === 'subscribers'
              ? 'border-[#10B468] font-bold text-[#1A2433]'
              : 'border-transparent text-[#64748B] hover:text-[#1A2433]'
          }`}
        >
          Բաժանորդներ ({subscribersTotal})
        </button>
      </div>

      {tab === 'buyers' && (
        <div className="relative pb-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              maxLength={SEARCH_MAX_LENGTH}
              aria-label="Փնտրել գնորդներ"
              aria-invalid={Boolean(searchError)}
              value={searchQuery}
              onBlur={onSearchBlur}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Անուն, հեռախոս, տարածք..."
              className={`w-52 rounded-lg border bg-[#F8FAFC] py-2 pr-3 pl-8 text-xs text-[#1E293B] outline-none focus:bg-white sm:w-64 ${
                searchError
                  ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/15'
                  : 'border-[#E2E8F0] focus:border-[#10B468]'
              }`}
            />
            <SearchValidationAlert
              message={searchError}
              className="right-0 left-auto w-max max-w-xs"
            />
          </div>
        </div>
      )}
    </div>
  )
}
