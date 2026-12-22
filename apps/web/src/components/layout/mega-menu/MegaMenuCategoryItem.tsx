import { Link } from '@tanstack/react-router'
import { ChevronRight, Package } from 'lucide-react'
import { getCategoryImageUrl } from '~/lib/media'
import type { Category } from '~/types/shop'

interface MegaMenuCategoryItemProps {
  cat: Category
  isHovered: boolean
  isMobileExpanded: boolean
  onHover: (slug: string) => void
  onToggleMobile: (slug: string) => void
  onClose: () => void
}

export function MegaMenuCategoryItem({
  cat,
  isHovered,
  isMobileExpanded,
  onHover,
  onToggleMobile,
  onClose,
}: MegaMenuCategoryItemProps) {
  const photo =
    getCategoryImageUrl(cat.files, 'small') || getCategoryImageUrl(cat.files, 'large')
  const isCutout = Boolean(photo && /\.(jpe?g)$/i.test(photo))
  const hasSubs = cat.subcategories.length > 0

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
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#0E9F5A]">
            <Package className="h-5 w-5" />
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
    <div>
      <Link
        to="/shop"
        search={{ category: cat.slug }}
        onMouseEnter={() => onHover(cat.slug)}
        onClick={onClose}
        className={`${
          hasSubs ? 'hidden lg:flex' : 'flex'
        } items-center justify-between gap-3 px-6 py-2.5 text-[14px] font-medium transition-colors ${
          isHovered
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
            onClick={() => onToggleMobile(cat.slug)}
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
                  onClick={onClose}
                  className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-bold text-[#0E9F5A] transition-colors hover:bg-white"
                >
                  <span>Բոլորը՝ {cat.name}</span>
                  <span className="text-[11px] font-semibold text-[#0E9F5A]/80">
                    {cat.itemCount}
                  </span>
                </Link>

                {cat.subcategories.map((sub) => (
                  <div key={sub.slug}>
                    <Link
                      to="/shop"
                      search={{ category: cat.slug, subcategory: sub.slug }}
                      onClick={onClose}
                      className="flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-[13px] font-medium text-[#45505E] transition-colors hover:bg-white hover:text-[#0E9F5A]"
                    >
                      <span className="truncate">{sub.name}</span>
                      <span className="shrink-0 text-[11px] text-[#8D9299]">{sub.itemCount}</span>
                    </Link>
                    {sub.subcategories && sub.subcategories.length > 0 && (
                      <div className="ml-3 space-y-0.5 border-l border-[#E5E7EB] pl-2.5">
                        {sub.subcategories.map((child) => (
                          <Link
                            key={child.slug}
                            to="/shop"
                            search={{ category: cat.slug, subcategory: child.slug }}
                            onClick={onClose}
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
}
