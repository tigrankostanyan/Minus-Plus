import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { BadgePercent, ChevronRight, Flame, Menu, X } from 'lucide-react'
import { CategoryIcon } from '~/components/common/CategoryIcon'
import { CATEGORY_PHOTOS } from '~/constants/categoryPhotos'
import { useBodyScrollLock } from '~/hooks/useBodyScrollLock'
import type { Category } from '~/types/shop'

export function CategoryMegaMenu({
  categories,
  compact = false,
}: {
  categories: Category[]
  compact?: boolean
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [hoveredSlug, setHoveredSlug] = useState<string | undefined>(undefined)
  const [expandedMobileSlug, setExpandedMobileSlug] = useState<string | undefined>(undefined)

  useBodyScrollLock(menuOpen)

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

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-expanded={menuOpen}
        aria-label={menuOpen ? 'Փակել բաժինների մենյուն' : 'Բացել բաժինների մենյուն'}
        onClick={() => setMenuOpen((prev) => !prev)}
        className={
          compact
            ? 'group inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] text-white transition-colors hover:bg-white/15 active:scale-95'
            : 'group inline-flex h-[42px] items-center justify-center gap-2 rounded-[10px] border border-white/35 bg-white/15 px-3.5 text-xs font-bold text-white backdrop-blur-xs transition-colors hover:border-white/60 hover:bg-white/25'
        }
      >
        {compact ? (
          <span aria-hidden="true" className="relative flex h-4 w-5 flex-col justify-between">
            <span
              className={`block h-[2px] rounded-full bg-white transition-all duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                menuOpen
                  ? 'w-5 translate-y-[7px] rotate-45'
                  : 'w-5 group-hover:w-3.5'
              }`}
            />
            <span
              className={`block h-[2px] rounded-full bg-white transition-all duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                menuOpen
                  ? 'w-0 translate-x-2 opacity-0'
                  : 'w-3.5 self-end group-hover:w-5'
              }`}
            />
            <span
              className={`block h-[2px] rounded-full bg-white transition-all duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                menuOpen
                  ? 'w-5 -translate-y-[7px] -rotate-45'
                  : 'w-4 group-hover:w-5'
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

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Մենյու"
        aria-hidden={!menuOpen}
        inert={!menuOpen || undefined}
        className={`fixed inset-0 z-[100] flex transition-[visibility] duration-[420ms] ${
          menuOpen ? 'visible pointer-events-auto' : 'invisible pointer-events-none'
        }`}
      >
        <div
          onClick={closeMenu}
          className={`absolute inset-0 bg-black/35 transition-opacity duration-[420ms] ease-out ${
            menuOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <div
          data-lenis-prevent
          className={`pm-thin-scroll relative z-[101] flex h-full w-[300px] max-w-[88vw] flex-col overflow-y-auto bg-white shadow-2xl transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
            menuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#EBEBEB] px-5 py-4 sm:hidden">
            <span className="text-base font-semibold text-[#1A2433]">Բաժիններ</span>
            <button
              type="button"
              aria-label="Փակել մենյուն"
              onClick={closeMenu}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#45505E] hover:bg-[#F3F3F3]"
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

            {categories.map((cat) => {
              const photo = CATEGORY_PHOTOS[cat.slug]
              const isCutout = Boolean(photo?.endsWith('.jpg'))
              const hasSubs = cat.subcategories.length > 0
              const isMobileExpanded = expandedMobileSlug === cat.slug
              const catRowInner = (
                <>
                  <span className="flex min-w-0 items-center gap-3.5">
                    {photo ? (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
                        <img
                          src={photo}
                          alt={cat.name}
                          width={80}
                          height={80}
                          loading="lazy"
                          decoding="async"
                          className={`h-full w-full ${
                            isCutout ? 'object-contain mix-blend-multiply' : 'object-cover'
                          }`}
                        />
                      </span>
                    ) : (
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${cat.bgClass}`}
                      >
                        <CategoryIcon
                          iconName={cat.iconName}
                          color={cat.accentColor}
                          className="h-5 w-5"
                        />
                      </span>
                    )}
                    <span className="truncate">{cat.name}</span>
                  </span>
                  {hasSubs && (
                    <ChevronRight
                      className={`h-4 w-4 shrink-0 text-[#8D9299] transition-transform duration-200 ${
                        isMobileExpanded ? 'rotate-90 text-[#0E9F5A] lg:rotate-0' : ''
                      }`}
                    />
                  )}
                </>
              )

              return (
                <div key={cat.slug}>
                  <Link
                    to="/shop"
                    search={{ category: cat.slug }}
                    onMouseEnter={() => setHoveredSlug(cat.slug)}
                    onClick={closeMenu}
                    className={`${
                      hasSubs ? 'hidden lg:flex' : 'flex'
                    } items-center justify-between gap-3 px-6 py-2.5 text-[14px] font-medium transition-colors ${
                      hoveredSlug === cat.slug
                        ? 'bg-[#F3FDF8] font-semibold text-[#0E9F5A]'
                        : 'text-[#1A2433] hover:bg-[#F3FDF8] hover:text-[#0E9F5A]'
                    }`}
                  >
                    {catRowInner}
                  </Link>

                  {hasSubs && (
                    <>
                      <button
                        type="button"
                        aria-expanded={isMobileExpanded}
                        onClick={() =>
                          setExpandedMobileSlug((prev) => (prev === cat.slug ? undefined : cat.slug))
                        }
                        className={`flex w-full items-center justify-between gap-3 px-6 py-2.5 text-left text-[14px] font-medium transition-colors lg:hidden ${
                          isMobileExpanded
                            ? 'bg-[#F3FDF8] font-semibold text-[#0E9F5A]'
                            : 'text-[#1A2433] hover:bg-[#F3FDF8] hover:text-[#0E9F5A]'
                        }`}
                      >
                        {catRowInner}
                      </button>

                      <div className="pm-accordion-panel lg:hidden" data-open={isMobileExpanded}>
                        <div className="pm-accordion-inner bg-[#FAFAFA]">
                          <div className="space-y-0.5 border-y border-[#F0F2F1] py-2 pl-12 pr-5">
                            <Link
                              to="/shop"
                              search={{ category: cat.slug }}
                              onClick={closeMenu}
                              className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-bold text-[#0E9F5A] transition-colors hover:bg-white"
                            >
                              <span>Բոլորը՝ {cat.shortName || cat.name}</span>
                              <span className="text-[11px] font-semibold text-[#0E9F5A]/80">
                                {cat.itemCount}
                              </span>
                            </Link>

                            {cat.subcategories.map((sub) => (
                              <div key={sub.slug}>
                                <Link
                                  to="/shop"
                                  search={{ category: cat.slug, subcategory: sub.slug }}
                                  onClick={closeMenu}
                                  className="flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-[13px] font-medium text-[#45505E] transition-colors hover:bg-white hover:text-[#0E9F5A]"
                                >
                                  <span className="truncate">{sub.name}</span>
                                  <span className="shrink-0 text-[11px] text-[#8D9299]">
                                    {sub.itemCount}
                                  </span>
                                </Link>
                                {sub.subcategories && sub.subcategories.length > 0 && (
                                  <div className="ml-3 space-y-0.5 border-l border-[#E5E7EB] pl-2.5">
                                    {sub.subcategories.map((child) => (
                                      <Link
                                        key={child.slug}
                                        to="/shop"
                                        search={{ category: cat.slug, subcategory: child.slug }}
                                        onClick={closeMenu}
                                        className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1 text-[12px] text-[#6B7682] transition-colors hover:bg-white hover:text-[#0E9F5A]"
                                      >
                                        <span className="truncate">{child.name}</span>
                                        <span className="shrink-0 text-[10px] text-[#8D9299]">
                                          {child.itemCount}
                                        </span>
                                      </Link>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )
            })}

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
          <div
            data-lenis-prevent
            className="pm-thin-scroll relative z-[101] hidden h-full w-[280px] overflow-y-auto border-l border-[#EBEBEB] bg-[#FAFAFA] px-5 py-6 shadow-xl lg:block"
          >
            <Link
              to="/shop"
              search={{ category: activeCat.slug }}
              onClick={closeMenu}
              className="mb-4 block text-sm font-semibold text-[#1A2433] transition-colors hover:text-[#0E9F5A]"
            >
              {activeCat.name}
            </Link>
            <ul className="space-y-1.5">
              {activeCat.subcategories.map((sub) => (
                <li key={sub.slug}>
                  <Link
                    to="/shop"
                    search={{ category: activeCat.slug, subcategory: sub.slug }}
                    onClick={closeMenu}
                    className="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-[13px] font-medium text-[#45505E] transition-colors hover:bg-white hover:text-[#0E9F5A]"
                  >
                    <span className="truncate">{sub.name}</span>
                    <span className="text-[11px] text-[#8D9299]">{sub.itemCount}</span>
                  </Link>
                  {sub.subcategories && sub.subcategories.length > 0 && (
                    <ul className="ml-3 mt-0.5 space-y-0.5 border-l border-[#E5E7EB] pl-2.5">
                      {sub.subcategories.map((child) => (
                        <li key={child.slug}>
                          <Link
                            to="/shop"
                            search={{ category: activeCat.slug, subcategory: child.slug }}
                            onClick={closeMenu}
                            className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[12px] text-[#6B7682] transition-colors hover:bg-white hover:text-[#0E9F5A]"
                          >
                            <span className="truncate">{child.name}</span>
                            <span className="text-[10px] text-[#8D9299]">{child.itemCount}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="button"
          aria-label="Փակել մենյուն"
          onClick={closeMenu}
          className={`relative z-[102] ml-4 mt-4 hidden h-9 w-9 shrink-0 items-center justify-center rounded-full text-white transition-[opacity,transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-110 hover:bg-white/15 sm:flex ${
            menuOpen ? 'translate-x-0 scale-100 opacity-100' : '-translate-x-3 scale-90 opacity-0'
          }`}
        >
          <X className="h-6 w-6 stroke-[1.8]" />
        </button>
      </div>
    </div>
  )
}
