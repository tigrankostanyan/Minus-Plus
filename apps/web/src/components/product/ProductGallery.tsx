import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  ShoppingBag,
  ZoomIn,
} from 'lucide-react'
import { useCartCount } from '~/hooks/useShopStore'
import { calcDiscountPercent } from '~/utils/format'
import { IMAGE_WIDTHS, optimizeImageUrl } from '~/utils/image'

const ProductZoomModal = lazy(() =>
  import('./ProductZoomModal').then((m) => ({ default: m.ProductZoomModal })),
)

interface ProductGalleryProps {
  name: string
  images: string[]
  price: number
  oldPrice?: number
}

function MobileGalleryTopBar() {
  const navigate = useNavigate()
  const router = useRouter()
  const cartCount = useCartCount()

  const handleBack = () => {
    const historyState = router.history.location.state as { __TSR_index?: number } | undefined
    if (typeof historyState?.__TSR_index === 'number' && historyState.__TSR_index > 0) {
      router.history.back()
      return
    }
    void navigate({ to: '/shop' })
  }

  return (
    <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-center justify-between md:hidden">
      <button
        type="button"
        onClick={handleBack}
        aria-label="Վերադառնալ"
        className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.05] bg-white/90 text-[#1E2F3B] shadow-xs backdrop-blur-md transition-transform active:scale-95"
      >
        <ArrowLeft className="h-5 w-5" />
      </button>

      <Link
        to="/cart"
        aria-label="Զամբյուղ"
        className="pointer-events-auto relative flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.05] bg-white/90 text-[#1E2F3B] shadow-xs backdrop-blur-md transition-transform active:scale-95"
      >
        <ShoppingBag className="h-5 w-5" />
        {cartCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] px-1 text-[9px] font-extrabold text-white ring-2 ring-white">
            {cartCount}
          </span>
        )}
      </Link>
    </div>
  )
}

export function ProductGallery({ name, images, price, oldPrice }: ProductGalleryProps) {
  const slides = images.length > 0 ? images : ['']
  const [activeIndex, setActiveIndex] = useState(0)
  const [hoverZoom, setHoverZoom] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [hasOpenedModal, setHasOpenedModal] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const scrollRafRef = useRef<number | null>(null)
  const programmaticTargetRef = useRef<number | null>(null)
  const programmaticTimerRef = useRef<number | null>(null)
  const discount = calcDiscountPercent(price, oldPrice)

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current)
      if (programmaticTimerRef.current !== null) window.clearTimeout(programmaticTimerRef.current)
    }
  }, [])

  const clearProgrammaticLock = useCallback(() => {
    programmaticTargetRef.current = null
    if (programmaticTimerRef.current !== null) {
      window.clearTimeout(programmaticTimerRef.current)
      programmaticTimerRef.current = null
    }
  }, [])

  const openModal = () => {
    setHasOpenedModal(true)
    setModalOpen(true)
  }

  const goTo = useCallback(
    (next: number, options?: { instant?: boolean }) => {
      const target = (next + slides.length) % slides.length
      setActiveIndex(target)
      const el = trackRef.current
      if (el && el.clientWidth > 0) {
        if (programmaticTimerRef.current !== null) {
          window.clearTimeout(programmaticTimerRef.current)
          programmaticTimerRef.current = null
        }
        programmaticTargetRef.current = target
        if (options?.instant) {
          el.scrollLeft = target * el.clientWidth
          requestAnimationFrame(() => {
            if (programmaticTargetRef.current === target) {
              programmaticTargetRef.current = null
            }
          })
        } else {
          el.scrollTo({ left: target * el.clientWidth, behavior: 'smooth' })
          programmaticTimerRef.current = window.setTimeout(() => {
            programmaticTargetRef.current = null
            programmaticTimerRef.current = null
          }, 500)
        }
      }
    },
    [slides.length],
  )

  const handleModalIndexChange = useCallback(
    (idx: number) => goTo(idx, { instant: true }),
    [goTo],
  )

  const handleScroll = useCallback(() => {
    if (scrollRafRef.current !== null) return
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null
      const el = trackRef.current
      if (!el || el.clientWidth <= 0) return

      if (programmaticTargetRef.current !== null) {
        const expectedLeft = programmaticTargetRef.current * el.clientWidth
        if (Math.abs(el.scrollLeft - expectedLeft) <= 2) {
          clearProgrammaticLock()
        } else {
          return
        }
      }

      const next = Math.max(
        0,
        Math.min(slides.length - 1, Math.round(el.scrollLeft / el.clientWidth)),
      )
      setActiveIndex((prev) => (prev === next ? prev : next))
    })
  }, [clearProgrammaticLock, slides.length])

  return (
    <div className="space-y-2.5 md:space-y-4">
      <div
        onMouseMove={(e) => {
          if (!hoverZoom || !imgRef.current) return
          const rect = e.currentTarget.getBoundingClientRect()
          const x = ((e.clientX - rect.left) / rect.width) * 100
          const y = ((e.clientY - rect.top) / rect.height) * 100
          imgRef.current.style.transformOrigin = `${x}% ${y}%`
        }}
        onMouseLeave={() => setHoverZoom(false)}
        className="group relative aspect-[5/4] overflow-hidden rounded-3xl border border-[#ECECEC] bg-[#F7F9F8] select-none md:aspect-[4/3]"
      >
        <MobileGalleryTopBar />

        {discount > 0 && (
          <span className="absolute bottom-3 left-3 z-10 rounded-full bg-gradient-to-r from-[#F59E0B] via-[#F9A825] to-[#EB8A00] px-3 py-1 text-xs font-extrabold text-white shadow-sm md:bottom-auto md:left-4 md:top-4 md:px-3.5 md:py-1.5 md:text-[13px]">
            -{discount}%
          </span>
        )}

        <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5 md:bottom-auto md:right-4 md:top-4 md:gap-2">
          <button
            type="button"
            onClick={() => setHoverZoom((prev) => !prev)}
            aria-label="Խոշորացնել տեղում"
            className={`hidden h-9 w-9 items-center justify-center rounded-xl border shadow-xs transition-colors md:flex ${
              hoverZoom
                ? 'border-[#1FD37F] bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] text-white'
                : 'border-[#ECECEC] bg-white/90 text-[#253D4E] hover:border-[#1FD37F] hover:text-[#0E9F5A]'
            }`}
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={openModal}
            aria-label="Մեծացնել նկարը"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/[0.05] bg-white/90 text-[#253D4E] shadow-xs backdrop-blur-sm transition-colors hover:border-[#1FD37F] hover:text-[#0E9F5A] md:h-auto md:w-auto md:gap-1.5 md:rounded-xl md:border-[#ECECEC] md:px-3 md:py-2 md:text-xs md:font-bold"
          >
            <Maximize2 className="h-4 w-4 md:h-3.5 md:w-3.5" />
            <span className="hidden md:inline">Մեծացնել</span>
          </button>
        </div>

        <div
          ref={trackRef}
          onScroll={slides.length > 1 ? handleScroll : undefined}
          onTouchStart={slides.length > 1 ? clearProgrammaticLock : undefined}
          onPointerDown={slides.length > 1 ? clearProgrammaticLock : undefined}
          onWheel={slides.length > 1 ? clearProgrammaticLock : undefined}
          className={`flex h-full w-full ${
            slides.length > 1 && !hoverZoom
              ? 'overflow-x-auto snap-x snap-mandatory overscroll-x-contain'
              : 'overflow-hidden'
          }`}
          style={slides.length > 1 ? { WebkitOverflowScrolling: 'touch' } : undefined}
        >
          {slides.map((src, i) => (
            <div
              key={`${src}-slide-${i}`}
              className="h-full w-full shrink-0 snap-center snap-always overflow-hidden"
            >
              <img
                ref={i === activeIndex ? imgRef : undefined}
                src={optimizeImageUrl(src, IMAGE_WIDTHS.gallery)}
                alt={name}
                width={800}
                height={600}
                loading={i === 0 ? 'eager' : 'lazy'}
                fetchPriority={i === 0 ? 'high' : undefined}
                decoding="async"
                draggable={false}
                onClick={openModal}
                className="h-full w-full cursor-zoom-in object-cover origin-center transition-transform duration-200"
                style={hoverZoom && i === activeIndex ? { transform: 'scale(1.8)' } : undefined}
              />
            </div>
          ))}
        </div>

        {slides.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Նախորդ նկարը"
              onClick={() => goTo(activeIndex - 1)}
              className="absolute left-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#253D4E] shadow-md transition-all hover:bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] hover:text-white md:flex"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Հաջորդ նկարը"
              onClick={() => goTo(activeIndex + 1)}
              className="absolute right-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#253D4E] shadow-md transition-all hover:bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468] hover:text-white md:flex"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="absolute bottom-4 right-4 hidden rounded-full bg-black/55 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-xs md:inline-block">
              {activeIndex + 1} / {slides.length}
            </span>
          </>
        )}
      </div>

      {slides.length > 1 && (
        <>
          <div className="flex items-center justify-center gap-1 pt-1 md:hidden">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Նկար ${i + 1}`}
                aria-current={i === activeIndex ? 'true' : undefined}
                onClick={() => goTo(i)}
                className="flex h-6 min-w-6 items-center justify-center"
              >
                <span
                  className={`h-2 rounded-full transition-all duration-300 ${
                    i === activeIndex ? 'w-5 bg-gradient-to-br from-[#2AE08B] via-[#1FD37F] to-[#10B468]' : 'w-2 bg-[#D6DCDA]'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="relative hidden md:block">
            <div className="flex gap-3 overflow-x-auto pb-1">
              {slides.map((img, i) => (
                <button
                  key={`${img}-thumb-${i}`}
                  type="button"
                  aria-label={`Նկար ${i + 1}`}
                  aria-current={i === activeIndex ? 'true' : undefined}
                  onClick={() => goTo(i)}
                  className={`h-20 w-20 aspect-square shrink-0 overflow-hidden rounded-2xl border-2 transition-all ${
                    i === activeIndex
                      ? 'border-[#1FD37F] ring-2 ring-[#1FD37F]/25 shadow-sm'
                      : 'border-[#ECECEC] opacity-75 hover:opacity-100 hover:border-[#BCE3C9]'
                  }`}
                >
                  <img
                    src={optimizeImageUrl(img, IMAGE_WIDTHS.thumb)}
                    alt={name}
                    width={80}
                    height={80}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {hasOpenedModal && (
        <Suspense fallback={null}>
          <ProductZoomModal
            open={modalOpen}
            name={name}
            images={slides}
            activeIndex={activeIndex}
            onIndexChange={handleModalIndexChange}
            onClose={() => setModalOpen(false)}
          />
        </Suspense>
      )}
    </div>
  )
}
