import { lazy, Suspense } from 'react'
import { Search, X } from 'lucide-react'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import type { Category } from '~/types/shop'
import { SEARCH_MAX_LENGTH } from '~/utils/searchValidation'
import { useHeaderSearch } from './useHeaderSearch'

const SearchAutocomplete = lazy(() =>
  import('./SearchAutocomplete').then((m) => ({ default: m.SearchAutocomplete })),
)

export function HeaderSearchBar({ categories }: { categories: Category[] }) {
  const {
    searchContainerRef,
    inputRef,
    query,
    category,
    matches,
    totalMatches,
    searching,
    searchError,
    dropdownOpen,
    activeIndex,
    shaking,
    error,
    quickQueries,
    setActiveIndex,
    openDropdown,
    submitSearch,
    handleSearch,
    handleInputKeyDown,
    handleInputChange,
    handleBlur,
    handleClear,
    handleSelectProduct,
    handleSelectQuickQuery,
  } = useHeaderSearch(categories)

  return (
    <form
      ref={searchContainerRef}
      onSubmit={handleSearch}
      className={`relative order-3 flex w-full items-center rounded-[10px] border bg-white py-1 pl-3 pr-1.5 shadow-xs transition-colors min-[380px]:pl-4 min-[576px]:order-2 min-[576px]:h-[42px] min-[576px]:flex-1 min-[576px]:py-0 sm:pl-5 sm:pr-2 ${
        error
          ? 'border-rose-400 focus-within:border-rose-500 ring-2 ring-rose-500/20'
          : 'border-white/90 focus-within:border-white focus-within:ring-2 focus-within:ring-white/35'
      } ${shaking ? 'search-shake' : ''}`}
    >
      <input
        ref={inputRef}
        id="header-search-input"
        name="q"
        type="text"
        inputMode="search"
        role="combobox"
        maxLength={SEARCH_MAX_LENGTH}
        aria-label="Որոնել մթերք"
        aria-expanded={dropdownOpen}
        aria-autocomplete="list"
        aria-invalid={Boolean(error)}
        value={query}
        onFocus={openDropdown}
        onBlur={handleBlur}
        onChange={(e) => handleInputChange(e.target.value)}
        onKeyDown={handleInputKeyDown}
        placeholder="Ցանկանում եմ գնել..."
        className="min-w-0 w-full bg-transparent px-1.5 py-1.5 text-base text-[#1A2433] placeholder:text-xs placeholder:text-[#8D9299] outline-none min-[380px]:px-2 sm:px-3 sm:text-sm sm:placeholder:text-sm"
      />

      {query && (
        <button
          type="button"
          aria-label="Մաքրել որոնումը"
          onClick={handleClear}
          className="mr-1 rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-[#253D4E]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      <button
        type="submit"
        aria-label="Որոնել"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-[#10B468] transition-colors hover:bg-[#E6FCF1] sm:h-9 sm:w-9"
      >
        <Search className="h-[18px] w-[18px] shrink-0 stroke-[2.2]" />
      </button>

      {!dropdownOpen && error && (
        <div className="absolute inset-x-0 top-full z-50 mt-2">
          <SearchValidationAlert variant="inline" message={error} />
        </div>
      )}

      {dropdownOpen && (
        <Suspense fallback={null}>
          <SearchAutocomplete
            open={dropdownOpen}
            loading={searching}
            searchError={searchError}
            validationError={error}
            query={query}
            category={category}
            matches={matches}
            totalMatches={totalMatches}
            quickQueries={quickQueries}
            activeIndex={activeIndex}
            onHoverIndex={setActiveIndex}
            onSelectProduct={handleSelectProduct}
            onSelectQuickQuery={handleSelectQuickQuery}
            onViewAll={() => submitSearch()}
          />
        </Suspense>
      )}
    </form>
  )
}
