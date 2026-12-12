import { useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, ChevronDown, ChevronRight, LayoutGrid } from 'lucide-react'
import { CategoryIcon } from '~/components/common/CategoryIcon'
import { useClickOutside } from '~/hooks/useClickOutside'
import type { Category } from '~/types/shop'

export function CategoryMegaMenu({ categories }: { categories: Category[] }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [hasOpened, setHasOpened] = useState(false)
  const [hoveredSlug, setHoveredSlug] = useState(categories[0]?.slug)
  const menuRef = useRef<HTMLDivElement>(null)
  const activeCat = categories.find((c) => c.slug === hoveredSlug) ?? categories[0]

  useClickOutside(menuRef, menuOpen, () => setMenuOpen(false))

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={menuOpen}
        onClick={() => {
          setHasOpened(true)
          setMenuOpen((prev) => !prev)
        }}
        className="btn-primary px-2.5 py-1.5 text-xs sm:px-4 sm:py-2.5 sm:text-sm"
      >
        <LayoutGrid className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
        <span className="hidden min-[370px]:inline">Բոլոր բաժինները</span>
        <span className="min-[370px]:hidden">Բաժիններ</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] sm:h-4 sm:w-4 ${menuOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {(menuOpen || hasOpened) && (
        <div
          aria-hidden={!menuOpen}
          inert={!menuOpen || undefined}
          data-lenis-prevent
          className={`absolute left-0 top-full z-40 mt-2 flex max-h-[80vh] w-[calc(100vw-1.5rem)] max-w-[340px] origin-top-left flex-col overflow-y-auto overscroll-contain rounded-2xl border border-[#DEF9EC] bg-white shadow-2xl transition-[opacity,translate,scale,visibility] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] sm:w-[600px] sm:max-w-[calc(100vw-2rem)] sm:flex-row sm:overflow-hidden ${
            menuOpen
              ? 'visible pointer-events-auto translate-y-0 scale-100 opacity-100'
              : 'invisible pointer-events-none -translate-y-1.5 scale-[0.98] opacity-0'
          }`}
        >
          <div className="w-full border-b border-[#F0F4F2] bg-[#F8FAF9] p-2.5 sm:max-h-[75vh] sm:w-60 sm:overflow-y-auto sm:overscroll-contain sm:border-b-0 sm:border-r">
          <p className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#47525A]">
            Բաժիններ
          </p>
          {categories.map((cat) => (
            <Link
              key={cat.slug}
              to="/shop"
              search={{ category: cat.slug }}
              onMouseEnter={() => setHoveredSlug(cat.slug)}
              onClick={(e) => {
                if (typeof window !== 'undefined' && window.innerWidth < 640) {
                  e.preventDefault()
                  setHoveredSlug(cat.slug)
                } else {
                  setMenuOpen(false)
                }
              }}
              className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                cat.slug === activeCat?.slug
                  ? 'bg-white text-[#0E9F5A] shadow-xs ring-1 ring-[#DEF9EC]'
                  : 'text-[#253D4E] hover:bg-white/80'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <CategoryIcon
                  iconName={cat.iconName}
                  color={cat.accentColor}
                  className="h-4 w-4 shrink-0"
                />
                <span className="truncate">{cat.name}</span>
              </span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-gray-400" />
            </Link>
          ))}
        </div>

        <div className="flex flex-1 flex-col justify-between p-3.5 sm:max-h-[75vh] sm:overflow-y-auto sm:overscroll-contain sm:p-4">
          {activeCat ? (
            <>
              <div>
                <p className="mb-3 text-xs font-extrabold text-[#253D4E]">
                  {activeCat.name} · Ենթաբաժիններ
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {activeCat.subcategories.map((sub) => (
                    <Link
                      key={sub.slug}
                      to="/shop"
                      search={{ category: activeCat.slug, subcategory: sub.slug }}
                      onClick={() => setMenuOpen(false)}
                      className="btn-milk justify-between px-3 py-2 text-xs sm:px-3.5 sm:py-2.5"
                    >
                      <span className="truncate">{sub.name}</span>
                      <span className="rounded-full bg-[#DEF9EC] px-2 py-0.5 text-[10px] font-bold text-[#0E9F5A]">
                        {sub.itemCount}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
              <Link
                to="/shop"
                search={{ category: activeCat.slug }}
                onClick={() => setMenuOpen(false)}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#0E9F5A] hover:underline"
              >
                <span>Դիտել ամբողջ բաժինը ({activeCat.itemCount})</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          ) : (
            <p className="text-xs text-[#47525A]">Բաժինները դեռ դատարկ են</p>
          )}
        </div>
      </div>
      )}
    </div>
  )
}
