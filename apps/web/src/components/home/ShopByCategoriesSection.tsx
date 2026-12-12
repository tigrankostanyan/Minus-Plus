import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { CategoryIcon } from '~/components/common/CategoryIcon'
import type { Category } from '~/types/shop'

interface ShopByCategoriesSectionProps {
  categories: Category[]
}

function getScrollBehavior(): ScrollBehavior {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'auto'
  }
  return 'smooth'
}

export const ShopByCategoriesSection = memo(function ShopByCategoriesSection({
  categories,
}: ShopByCategoriesSectionProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const scrollRafRef = useRef<number | null>(null)
  const suppressClickRef = useRef(false)
  const suppressTimerRef = useRef<number | null>(null)

  const dragRef = useRef<{
    active: boolean
    pointerId: number | null
    startX: number
    startScrollLeft: number
    moved: boolean
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  })

  const [pageCount, setPageCount] = useState(1)
  const [activePage, setActivePage] = useState(0)
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  const getPageOffsets = useCallback(
    (track: HTMLDivElement): number[] => {
      const style = getComputedStyle(track)
      const cols = Math.max(1, Number.parseInt(style.getPropertyValue('--cat-cols'), 10) || 8)
      const maxScrollLeft = Math.max(0, track.scrollWidth - track.clientWidth)
      if (maxScrollLeft <= 2) return [0]

      const totalPages = Math.max(1, Math.ceil(categories.length / cols))
      const paddingLeft = Number.parseFloat(style.paddingLeft || '0')
      const offsets: number[] = []

      for (let p = 0; p < totalPages; p += 1) {
        let offset = 0
        if (p === 0) {
          offset = 0
        } else if (p === totalPages - 1) {
          offset = maxScrollLeft
        } else {
          const child = track.children[p * cols] as HTMLElement | undefined
          offset = Math.min(maxScrollLeft, Math.max(0, (child?.offsetLeft ?? 0) - paddingLeft))
        }

        if (offsets.length === 0 || Math.abs(offset - offsets[offsets.length - 1]) > 2) {
          offsets.push(offset)
        }
      }

      return offsets.length > 0 ? offsets : [0]
    },
    [categories.length],
  )

  const syncScrollState = useCallback(() => {
    const track = trackRef.current
    if (!track) return

    const offsets = getPageOffsets(track)
    const maxScrollLeft = Math.max(0, track.scrollWidth - track.clientWidth)
    const scrollLeft = track.scrollLeft

    let nextActive = 0
    if (maxScrollLeft > 2) {
      if (scrollLeft <= 2) {
        nextActive = 0
      } else if (scrollLeft >= maxScrollLeft - 2) {
        nextActive = offsets.length - 1
      } else {
        let minDist = Infinity
        for (let i = 0; i < offsets.length; i += 1) {
          const dist = Math.abs(offsets[i] - scrollLeft)
          if (dist < minDist) {
            minDist = dist
            nextActive = i
          }
        }
      }
    }

    const nextPrev = maxScrollLeft > 2 && scrollLeft > 2
    const nextNext = maxScrollLeft > 2 && scrollLeft < maxScrollLeft - 2

    setPageCount((prev) => (prev === offsets.length ? prev : offsets.length))
    setActivePage((prev) => (prev === nextActive ? prev : nextActive))
    setCanScrollPrev((prev) => (prev === nextPrev ? prev : nextPrev))
    setCanScrollNext((prev) => (prev === nextNext ? prev : nextNext))
  }, [getPageOffsets])

  useEffect(() => {
    syncScrollState()
    const track = trackRef.current
    if (!track) return

    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        syncScrollState()
      })
      observer.observe(track)
    }

    window.addEventListener('resize', syncScrollState)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', syncScrollState)
    }
  }, [syncScrollState])

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current)
      }
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current)
      }
    }
  }, [])

  const handleScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null
      syncScrollState()
    })
  }, [syncScrollState])

  const scrollToPage = useCallback(
    (pageIdx: number) => {
      const track = trackRef.current
      if (!track) return
      const offsets = getPageOffsets(track)
      const clamped = Math.max(0, Math.min(offsets.length - 1, pageIdx))
      track.scrollTo({
        left: offsets[clamped],
        behavior: getScrollBehavior(),
      })
    },
    [getPageOffsets],
  )

  const stepPage = useCallback(
    (delta: -1 | 1) => {
      const track = trackRef.current
      if (!track) return
      const offsets = getPageOffsets(track)
      const maxScrollLeft = Math.max(0, track.scrollWidth - track.clientWidth)
      const current = track.scrollLeft

      let target = delta === 1 ? maxScrollLeft : 0
      if (delta === 1) {
        const nextOffset = offsets.find((offset) => offset > current + 4)
        target = nextOffset ?? maxScrollLeft
      } else {
        for (let i = offsets.length - 1; i >= 0; i -= 1) {
          if (offsets[i] < current - 4) {
            target = offsets[i]
            break
          }
        }
      }

      track.scrollTo({
        left: target,
        behavior: getScrollBehavior(),
      })
    },
    [getPageOffsets],
  )

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (pageCount <= 1) return
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      const track = trackRef.current
      if (!track) return

      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startScrollLeft: track.scrollLeft,
        moved: false,
      }
    },
    [pageCount],
  )

  const handlePointerMove = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current
    if (!state.active || e.pointerId !== state.pointerId) return
    const track = trackRef.current
    if (!track) return

    const dx = e.clientX - state.startX
    if (!state.moved) {
      if (Math.abs(dx) <= 6) return
      state.moved = true
      setIsDragging(true)
      try {
        track.setPointerCapture(e.pointerId)
      } catch {
        // Ignore pointer capture errors on unsupported pointers
      }
    }

    track.scrollLeft = state.startScrollLeft - dx
  }, [])

  const finishPointerDrag = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current
    if (!state.active || (state.pointerId !== null && e.pointerId !== state.pointerId)) {
      return
    }

    const track = trackRef.current
    const didMove = state.moved
    const pointerId = state.pointerId

    state.active = false
    state.pointerId = null
    state.moved = false
    setIsDragging(false)

    if (track && pointerId !== null) {
      try {
        if (track.hasPointerCapture(pointerId)) {
          track.releasePointerCapture(pointerId)
        }
      } catch {
        // Ignore release errors
      }
    }

    if (!didMove || !track) return

    suppressClickRef.current = true
    if (suppressTimerRef.current !== null) {
      window.clearTimeout(suppressTimerRef.current)
    }
    suppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false
      suppressTimerRef.current = null
    }, 0)

    const maxScrollLeft = Math.max(0, track.scrollWidth - track.clientWidth)
    const paddingLeft = Number.parseFloat(getComputedStyle(track).paddingLeft || '0')
    const current = track.scrollLeft
    let nearest = Math.min(maxScrollLeft, Math.max(0, current))
    let minDist = Infinity

    for (let i = 0; i < track.children.length; i += 1) {
      const child = track.children[i] as HTMLElement
      const edge = Math.min(maxScrollLeft, Math.max(0, child.offsetLeft - paddingLeft))
      const dist = Math.abs(edge - current)
      if (dist < minDist) {
        minDist = dist
        nearest = edge
      }
    }

    const maxDist = Math.abs(maxScrollLeft - current)
    if (maxDist < minDist) {
      nearest = maxScrollLeft
    }

    track.scrollTo({
      left: nearest,
      behavior: getScrollBehavior(),
    })
  }, [])

  const handleClickCapture = useCallback((e: MouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return
    suppressClickRef.current = false
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (pageCount <= 1) return
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select')) return
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        stepPage(-1)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        stepPage(1)
      }
    },
    [pageCount, stepPage],
  )

  if (categories.length === 0) return null

  const hasOverflow = pageCount > 1

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label="Գնումներ ըստ բաժինների"
      onKeyDown={handleKeyDown}
      className="cv-auto-sm mt-12"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:mb-6">
        <h2 className="section-heading">Գնումներ ըստ բաժինների</h2>

        <div className="flex items-center gap-3">
          {hasOverflow && (
            <>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Նախորդ բաժինները"
                  disabled={!canScrollPrev}
                  onClick={() => stepPage(-1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#ECECEC] bg-white text-[#253D4E] shadow-2xs transition-colors hover:border-[#BCE3C9] hover:bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] hover:text-white disabled:opacity-40 disabled:hover:border-[#ECECEC] disabled:hover:bg-white disabled:hover:text-[#253D4E] sm:h-9 sm:w-9"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Հաջորդ բաժինները"
                  disabled={!canScrollNext}
                  onClick={() => stepPage(1)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#ECECEC] bg-white text-[#253D4E] shadow-2xs transition-colors hover:border-[#BCE3C9] hover:bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] hover:text-white disabled:opacity-40 disabled:hover:border-[#ECECEC] disabled:hover:bg-white disabled:hover:text-[#253D4E] sm:h-9 sm:w-9"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <span aria-hidden="true" className="h-4 w-px bg-[#ECECEC]" />
            </>
          )}

          <Link
            to="/shop"
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#47525A] transition-colors hover:text-[#0E9F5A]"
          >
            <span>Բոլոր բաժինները</span>
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div
        ref={trackRef}
        onScroll={handleScroll}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        onLostPointerCapture={finishPointerDrag}
        onClickCapture={handleClickCapture}
        style={hasOverflow ? { WebkitOverflowScrolling: 'touch' } : undefined}
        className={`[--cat-cols:2] min-[480px]:[--cat-cols:4] lg:[--cat-cols:6] xl:[--cat-cols:8] [--cat-gap:10px] sm:[--cat-gap:14px] flex overflow-x-auto overscroll-x-contain gap-[var(--cat-gap)] scroll-px-1.5 -mx-1.5 px-1.5 -my-2 py-2 ${
          hasOverflow
            ? isDragging
              ? 'snap-none cursor-grabbing select-none'
              : 'snap-x snap-mandatory cursor-grab'
            : ''
        }`}
      >
        {categories.map((cat) => (
          <Link
            key={cat.slug}
            to="/shop"
            search={{ category: cat.slug }}
            draggable={false}
            style={{
              flex: '0 0 calc((100% - (var(--cat-cols) - 1) * var(--cat-gap)) / var(--cat-cols))',
            }}
            className={`group flex shrink-0 snap-start flex-col items-center justify-center rounded-2xl border border-transparent ${cat.bgClass} p-3 text-center transition-[border-color,box-shadow] duration-200 hover:border-[#BCE3C9] hover:shadow-md sm:p-4 xl:p-3.5 2xl:p-5`}
          >
            <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-xs transition-transform duration-200 group-hover:scale-105 sm:mb-3 sm:h-14 sm:w-14">
              <CategoryIcon
                iconName={cat.iconName}
                color={cat.accentColor}
                className="h-6 w-6 sm:h-7 sm:w-7"
              />
            </div>
            <h3 className="text-xs font-bold leading-snug text-[#253D4E] transition-colors group-hover:text-[#0E9F5A]">
              {cat.shortName}
            </h3>
            <span className="mt-1 text-[11px] text-[#47525A]">{cat.itemCount} ապրանք</span>
          </Link>
        ))}
      </div>

      {hasOverflow && (
        <div className="mt-3.5 flex items-center justify-center gap-1">
          {Array.from({ length: pageCount }, (_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Բաժինների էջ ${idx + 1}`}
              aria-current={idx === activePage ? 'true' : undefined}
              onClick={() => scrollToPage(idx)}
              className="flex h-6 min-w-5 items-center justify-center"
            >
              <span
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  idx === activePage ? 'w-6 bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468]' : 'w-1.5 bg-[#D4DDD8] hover:bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468]/50'
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  )
})
