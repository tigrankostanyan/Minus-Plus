import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { Search, X } from 'lucide-react'
import { CustomSelect } from '~/components/common/CustomSelect'
import { SearchValidationAlert } from '~/components/common/SearchValidationAlert'
import { useClickOutside } from '~/hooks/useClickOutside'
import { useSearchValidation } from '~/hooks/useSearchValidation'
import { filterProductsPage } from '~/services/productService'
import type { Category, CategorySlug, Product, SortOption } from '~/types/shop'
import {
  SEARCH_MAX_LENGTH,
  normalizeSearchQuery,
  sanitizeSearchInput,
} from '~/utils/searchValidation'

const SearchAutocomplete = lazy(() =>
  import('./SearchAutocomplete').then((m) => ({ default: m.SearchAutocomplete })),
)

export function HeaderSearchBar({ categories }: { categories: Category[] }) {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const urlQuery = useRouterState({
    select: (s) => {
      const q = (s.location.search as { q?: unknown } | undefined)?.q
      return typeof q === 'string' ? q : ''
    },
  })
  const urlCategory = useRouterState({
    select: (s): CategorySlug | 'all' => {
      const cat = (s.location.search as { category?: unknown } | undefined)?.category
      return typeof cat === 'string' ? (cat as CategorySlug) : 'all'
    },
  })
  const urlSort = useRouterState({
    select: (s) => {
      const sort = (s.location.search as { sort?: unknown } | undefined)?.sort
      return typeof sort === 'string' ? (sort as SortOption) : undefined
    },
  })
  const urlMaxPrice = useRouterState({
    select: (s) => {
      const mp = (s.location.search as { maxPrice?: unknown } | undefined)?.maxPrice
      return typeof mp === 'number' && Number.isFinite(mp) ? mp : undefined
    },
  })
  const urlTags = useRouterState({
    select: (s) => {
      const tags = (s.location.search as { tags?: unknown } | undefined)?.tags
      return typeof tags === 'string' ? tags : undefined
    },
  })

  const categoryOptions = useMemo(
    () => [
      { value: 'all', label: 'Բոլոր բաժինները' },
      ...categories.map((cat) => ({ value: cat.slug, label: cat.name })),
    ],
    [categories],
  )

  const quickQueries = useMemo(
    () => categories.slice(0, 6).map((c) => c.shortName || c.name),
    [categories],
  )

  const [query, setQuery] = useState(urlQuery)
  const [category, setCategory] = useState<CategorySlug | 'all'>(urlCategory)
  const [matches, setMatches] = useState<Product[]>([])
  const [totalMatches, setTotalMatches] = useState(0)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [shaking, setShaking] = useState(false)
  const searchContainerRef = useRef<HTMLFormElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const {
    error,
    shakeKey,
    clearError,
    sanitizeChange,
    sanitizeBlur,
    validateSubmit,
  } = useSearchValidation({ mode: 'default' })

  const visibleCount = Math.min(matches.length, 6)

  useEffect(() => {
    if (shakeKey === 0) return
    setShaking(true)
    const timer = window.setTimeout(() => setShaking(false), 340)
    return () => window.clearTimeout(timer)
  }, [shakeKey])

  useEffect(() => {
    const trimmed = normalizeSearchQuery(query)
    if (!dropdownOpen || trimmed.length < 2) {
      if (trimmed.length < 2) {
        setMatches([])
        setTotalMatches(0)
      }
      setSearching(false)
      setSearchError(false)
      return
    }

    let cancelled = false
    setSearching(true)
    setSearchError(false)
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await filterProductsPage(
          { query: trimmed, category, limit: 6 },
          controller.signal,
        )
        if (!cancelled && !res.aborted) {
          if (res.error) {
            setSearchError(true)
            setMatches([])
            setTotalMatches(0)
          } else {
            setSearchError(false)
            setMatches(res.products)
            setTotalMatches(res.total)
          }
        }
      } finally {
        if (!cancelled) {
          setSearching(false)
        }
      }
    }, 200)

    return () => {
      cancelled = true
      controller.abort()
      clearTimeout(timer)
    }
  }, [query, category, dropdownOpen])

  useEffect(() => {
    if (pathname === '/shop') {
      setQuery(normalizeSearchQuery(urlQuery))
      setCategory(urlCategory)
    } else {
      setQuery('')
      setCategory('all')
    }
    setDropdownOpen(false)
    setActiveIndex(-1)
    clearError()
  }, [pathname, urlCategory, urlQuery, clearError])

  useClickOutside(searchContainerRef, dropdownOpen, () => setDropdownOpen(false))

  const submitSearch = (targetQuery = query) => {
    const validQuery = validateSubmit(targetQuery, inputRef)
    if (!validQuery) {
      setDropdownOpen(false)
      setActiveIndex(-1)
      setQuery((prev) => sanitizeSearchInput(prev).value.trim())
      return
    }
    setDropdownOpen(false)
    setActiveIndex(-1)
    clearError()
    setQuery(validQuery)
    navigate({
      to: '/shop',
      search: {
        ...(pathname === '/shop'
          ? {
              sort: urlSort,
              maxPrice: urlMaxPrice,
              tags: urlTags,
            }
          : {}),
        q: validQuery,
        category: category !== 'all' ? category : undefined,
      },
    })
  }

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    if (dropdownOpen && activeIndex >= 0 && matches[activeIndex]) {
      setDropdownOpen(false)
      setActiveIndex(-1)
      navigate({
        to: '/product/$productId',
        params: { productId: matches[activeIndex].id },
      })
      return
    }
    submitSearch()
  }

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setDropdownOpen(false)
      setActiveIndex(-1)
      return
    }
    if (!dropdownOpen || visibleCount === 0) return

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((prev) => (prev + 1) % visibleCount)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((prev) => (prev <= 0 ? visibleCount - 1 : prev - 1))
    }
  }

  return (
    <form
      ref={searchContainerRef}
      onSubmit={handleSearch}
      className={`relative order-3 flex w-full items-center rounded-full border bg-[#F6F8F7] py-1 pl-3 pr-1 shadow-2xs transition-colors focus-within:bg-white sm:rounded-2xl sm:border-2 sm:bg-white sm:py-1.5 sm:pl-3 sm:pr-1.5 sm:shadow-xs lg:order-2 lg:max-w-2xl lg:flex-1 xl:max-w-3xl 2xl:max-w-4xl ${
        error
          ? 'border-rose-400 focus-within:border-rose-500 ring-2 ring-rose-500/15 sm:border-rose-400'
          : 'border-[#E5EAE7] focus-within:border-[#1FD37F] sm:border-[#BCE3C9]'
      } ${shaking ? 'search-shake' : ''}`}
    >
      <div
        className="hidden sm:block"
        onPointerDown={() => {
          setDropdownOpen(false)
          setActiveIndex(-1)
        }}
        onFocus={() => {
          setDropdownOpen(false)
          setActiveIndex(-1)
        }}
      >
        <CustomSelect
          value={category}
          options={categoryOptions}
          onChange={(val) => {
            setCategory(val as CategorySlug | 'all')
            setActiveIndex(-1)
          }}
          ariaLabel="Ընտրել բաժինը"
          variant="embedded"
        />
      </div>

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
        onFocus={() => setDropdownOpen(true)}
        onBlur={() => sanitizeBlur(query, setQuery)}
        onChange={(e) => {
          sanitizeChange(e.target.value, (clean) => {
            setQuery(clean)
            setActiveIndex(-1)
            setDropdownOpen(true)
          })
        }}
        onKeyDown={handleInputKeyDown}
        placeholder="Որոնել մթերք՝ թթվասեր, սուրճ, պանիր..."
        className="min-w-0 w-full bg-transparent px-2 py-1.5 text-base text-[#253D4E] placeholder:text-xs placeholder:text-[#47525A] outline-none sm:px-3 sm:text-sm sm:placeholder:text-sm"
      />

      {query && (
        <button
          type="button"
          aria-label="Մաքրել որոնումը"
          onClick={() => {
            setQuery('')
            setMatches([])
            setActiveIndex(-1)
            clearError()
            setDropdownOpen(true)
            inputRef.current?.focus()
          }}
          className="mr-1 rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-[#253D4E]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      <button
        type="submit"
        aria-label="Որոնել"
        className="btn-primary shrink-0 gap-1.5 rounded-xl border-0 px-2.5 py-2 text-xs font-bold sm:px-4 sm:py-2.5"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline">Որոնել</span>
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
            onSelectProduct={(productId) => {
              setDropdownOpen(false)
              setActiveIndex(-1)
              navigate({ to: '/product/$productId', params: { productId } })
            }}
            onSelectQuickQuery={(chip) => {
              setQuery(chip)
              submitSearch(chip)
            }}
            onViewAll={() => submitSearch()}
          />
        </Suspense>
      )}
    </form>
  )
}
