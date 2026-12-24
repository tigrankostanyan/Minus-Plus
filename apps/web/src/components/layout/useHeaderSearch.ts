import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useClickOutside } from '~/hooks/useClickOutside'
import { useSearchValidation } from '~/hooks/useSearchValidation'
import { filterProductsPage } from '~/services/productService'
import type { Category, CategorySlug, Product, SortOption } from '~/types/shop'
import { consumeEarlySearch, hasSearchRouteChanged } from '~/utils/earlySearch'
import { normalizeSearchQuery, sanitizeSearchInput } from '~/utils/searchValidation'

export function useHeaderSearch(categories: Category[]) {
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

  const quickQueries = useMemo(
    () => categories.slice(0, 6).map((c) => c.name),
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
  const prevLocationRef = useRef({ pathname, urlCategory, urlQuery })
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
    const inputEl = inputRef.current
    const domFocused =
      typeof document !== 'undefined' && Boolean(inputEl) && document.activeElement === inputEl
    const early = consumeEarlySearch(
      typeof window !== 'undefined' ? window : undefined,
      inputEl ? { value: inputEl.value, focused: domFocused } : null,
    )
    if (!early || (pathname === '/shop' && urlQuery.trim().length > 0)) return
    const { value: clean } = sanitizeSearchInput(early.value)
    if (!clean) return
    setQuery(clean)
    if (early.focused) {
      setDropdownOpen(true)
      if (inputEl && document.activeElement === inputEl) {
        const pos = early.selectionStart !== null ? Math.min(early.selectionStart, clean.length) : clean.length
        try {
          inputEl.setSelectionRange(pos, pos)
        } catch { /* ignore non-text selection errors */ }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const prev = prevLocationRef.current
    const next = { pathname, urlCategory, urlQuery }
    if (!hasSearchRouteChanged(prev, next)) return
    prevLocationRef.current = next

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
    } else if (e.key === 'Enter' && activeIndex >= 0 && matches[activeIndex]) {
      e.preventDefault()
      setDropdownOpen(false)
      setActiveIndex(-1)
      navigate({
        to: '/product/$productId',
        params: { productId: matches[activeIndex].id },
      })
    }
  }

  const handleInputChange = (rawValue: string) => {
    sanitizeChange(rawValue, (clean) => {
      setQuery(clean)
      setActiveIndex(-1)
      setDropdownOpen(true)
    })
  }

  const handleBlur = () => {
    sanitizeBlur(query, setQuery)
  }

  const handleClear = () => {
    setQuery('')
    setMatches([])
    setActiveIndex(-1)
    clearError()
    setDropdownOpen(true)
    inputRef.current?.focus()
  }

  const handleSelectProduct = (productId: string) => {
    setDropdownOpen(false)
    setActiveIndex(-1)
    navigate({ to: '/product/$productId', params: { productId } })
  }

  const handleSelectQuickQuery = (chip: string) => {
    setQuery(chip)
    submitSearch(chip)
  }

  return {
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
    openDropdown: () => setDropdownOpen(true),
    submitSearch,
    handleSearch,
    handleInputKeyDown,
    handleInputChange,
    handleBlur,
    handleClear,
    handleSelectProduct,
    handleSelectQuickQuery,
  }
}
