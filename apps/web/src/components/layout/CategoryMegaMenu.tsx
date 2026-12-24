import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { BadgePercent, Flame, Menu, X } from 'lucide-react'
import { useBodyScrollLock } from '~/hooks/useBodyScrollLock'
import type { Category } from '~/types/shop'
import { MegaMenuCategoryItem } from './mega-menu/MegaMenuCategoryItem'
import { MegaMenuSubcategoryPanel } from './mega-menu/MegaMenuSubcategoryPanel'

export function CategoryMegaMenu({
  categories,
  compact = false,
}: {
  categories: Category[]
  compact?: boolean
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [visible, setVisible] = useState(false)
  const [hoveredSlug, setHoveredSlug] = useState<string | undefined>(undefined)
  const [expandedMobileSlug, setExpandedMobileSlug] = useState<string | undefined>(undefined)

  useBodyScrollLock(menuOpen || mounted)

  useEffect(() => {
    if (menuOpen) {
      setMounted(true)
      let raf2 = 0
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setVisible(true))
      })
      return () => {
        cancelAnimationFrame(raf1)
        if (raf2) cancelAnimationFrame(raf2)
      }
    }
    setVisible(false)
    const timer = window.setTimeout(() => setMounted(false), 420)
    return () => window.clearTimeout(timer)
  }, [menuOpen])

  useEffect(() => {
    if (!menuOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [menuOpen])

  const activeCat = categories.find((c) => c.slug === hoveredSlug)

  const closeMenu = () => {
    setMenuOpen(false)
    setHoveredSlug(undefined)
    setExpandedMobileSlug(undefined)
  }

  const handleToggleMobile = (slug: string) => {
    setExpandedMobileSlug((prev) => (prev === slug ? undefined : slug))
  }

  return (
    <div className="relative flex shrink-0 items-center">
      <button
        type="button"
        aria-expanded={menuOpen}
        aria-label={menuOpen ? 'Փակել բաժինների մենյուն' : 'Բացել բաժինների մենյուն'}
        onClick={() => setMenuOpen((prev) => !prev)}
        className={
          compact
            ? 'group flex h-[34px] w-[38px] items-center justify-center rounded-[10px] bg-white/14 text-white backdrop-blur-xs transition-colors hover:bg-white/22 active:scale-95'
            : 'group inline-flex h-[42px] items-center justify-center gap-2 rounded-[10px] border border-white/35 bg-white/15 px-3.5 text-xs font-bold text-white backdrop-blur-xs transition-colors hover:border-white/60 hover:bg-white/25'
        }
      >
        {compact ? (
          <span aria-hidden="true" className="relative flex h-4 w-5 flex-col justify-between">
            <span
              className={`block h-[2px] rounded-full bg-white transition-all duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                menuOpen ? 'w-5 translate-y-[7px] rotate-45' : 'w-5 group-hover:w-3.5'
              }`}
            />
            <span
              className={`block h-[2px] rounded-full bg-white transition-all duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                menuOpen ? 'w-0 translate-x-2 opacity-0' : 'w-3.5 self-end group-hover:w-5'
              }`}
            />
            <span
              className={`block h-[2px] rounded-full bg-white transition-all duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                menuOpen ? 'w-5 -translate-y-[7px] -rotate-45' : 'w-4 group-hover:w-5'
              }`}
            />
          </span>
        ) : (
          <>
            <Menu className="h-4.5 w-4.5 stroke-[2] text-white transition-transform duration-200 group-hover:scale-105" />
            <span>Կատալոգ</span>
          </>
        )}
      </button>

      {mounted && (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Մենյու"
        aria-hidden={!visible}
        inert={!visible || undefined}
        className={`fixed inset-0 z-[100] flex overflow-hidden transition-[visibility] duration-[420ms] ${
          visible ? 'visible pointer-events-auto' : 'invisible pointer-events-none'
        }`}
      >
        <div
          onClick={closeMenu}
          className={`absolute inset-0 bg-black/35 transition-opacity duration-[420ms] ease-out ${
            visible ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <div
          data-lenis-prevent
          className={`pm-thin-scroll relative z-[101] flex h-full w-[300px] max-w-[88vw] flex-col overflow-y-auto bg-white shadow-2xl transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
            visible ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#EBEBEB] px-4 py-2.5 sm:hidden">
            <span className="text-base font-semibold text-[#1A2433]">Բաժիններ</span>
            <button
              type="button"
              aria-label="Փակել մենյուն"
              onClick={closeMenu}
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#45505E] hover:bg-[#F3F3F3]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 py-3">
            <Link
              to="/shop"
              search={{ tab: 'popular' }}
              onClick={closeMenu}
              className="flex items-center gap-3.5 px-6 py-3 text-[14px] font-medium text-[#1A2433] transition-colors hover:bg-[#F3FDF8] hover:text-[#0E9F5A]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-500">
                <Flame className="h-4.5 w-4.5" />
              </span>
              <span>Թոփ ապրանքներ</span>
            </Link>

            <Link
              to="/shop"
              search={{ tab: 'deals' }}
              onClick={closeMenu}
              className="flex items-center gap-3.5 px-6 py-3 text-[14px] font-medium text-[#1A2433] transition-colors hover:bg-[#F3FDF8] hover:text-[#0E9F5A]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E6FCF1] text-[#0E9F5A]">
                <BadgePercent className="h-4.5 w-4.5" />
              </span>
              <span>Զեղչեր և ակցիաներ</span>
            </Link>

            <div className="mx-5 my-2 h-px bg-[#EBEBEB]" />

            {categories.map((cat) => (
              <MegaMenuCategoryItem
                key={cat.slug}
                cat={cat}
                isHovered={hoveredSlug === cat.slug}
                isMobileExpanded={expandedMobileSlug === cat.slug}
                onHover={setHoveredSlug}
                onToggleMobile={handleToggleMobile}
                onClose={closeMenu}
              />
            ))}

            <div className="mx-5 my-2 h-px bg-[#EBEBEB]" />

            <div className="space-y-1 px-6 py-2 text-[13px] text-[#45505E]">
              <Link
                to="/shop"
                search={{}}
                onClick={closeMenu}
                className="block py-1.5 transition-colors hover:text-[#0E9F5A]"
              >
                Ամբողջ տեսականին
              </Link>
              <Link
                to="/delivery"
                onClick={closeMenu}
                className="block py-1.5 transition-colors hover:text-[#0E9F5A]"
              >
                Առաքում և վճարում
              </Link>
              <Link
                to="/about"
                onClick={closeMenu}
                className="block py-1.5 transition-colors hover:text-[#0E9F5A]"
              >
                Մեր մասին
              </Link>
            </div>
          </div>
        </div>

        {activeCat && activeCat.subcategories.length > 0 && (
          <MegaMenuSubcategoryPanel category={activeCat} onClose={closeMenu} />
        )}

        <button
          type="button"
          aria-label="Փակել մենյուն"
          onClick={closeMenu}
          className={`relative z-[102] ml-4 mt-4 hidden h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition-[opacity,transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-110 hover:bg-white/15 sm:flex ${
            visible ? 'translate-x-0 scale-100 opacity-100' : '-translate-x-3 scale-90 opacity-0'
          }`}
        >
          <X className="h-6 w-6 stroke-[1.8]" />
        </button>
      </div>
      )}
    </div>
  )
}
