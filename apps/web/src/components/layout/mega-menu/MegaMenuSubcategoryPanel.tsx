import { Link } from '@tanstack/react-router'
import type { Category } from '~/types/shop'

interface MegaMenuSubcategoryPanelProps {
  category: Category
  onClose: () => void
}

export function MegaMenuSubcategoryPanel({
  category,
  onClose,
}: MegaMenuSubcategoryPanelProps) {
  return (
    <div
      data-lenis-prevent
      className="pm-thin-scroll relative z-[101] hidden h-full w-[280px] overflow-y-auto border-l border-[#EBEBEB] bg-[#FAFAFA] px-5 py-6 shadow-xl lg:block"
    >
      <Link
        to="/shop"
        search={{ category: category.slug }}
        onClick={onClose}
        className="mb-4 block text-sm font-semibold text-[#1A2433] transition-colors hover:text-[#0E9F5A]"
      >
        {category.name}
      </Link>
      <ul className="space-y-1.5">
        {category.subcategories.map((sub) => (
          <li key={sub.slug}>
            <Link
              to="/shop"
              search={{ category: category.slug, subcategory: sub.slug }}
              onClick={onClose}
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
                      search={{ category: category.slug, subcategory: child.slug }}
                      onClick={onClose}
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
  )
}
