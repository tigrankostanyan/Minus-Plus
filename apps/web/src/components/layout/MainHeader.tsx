import type { Category } from '~/types/shop'
import { BrandLogo } from './BrandLogo'
import { CategoryMegaMenu } from './CategoryMegaMenu'
import { HeaderSearchBar } from './HeaderSearchBar'
import {
  HeaderCartLink,
  HeaderLocationButton,
  HeaderWishlistLink,
} from './HeaderShopLinks'
import { TopUtilityBar } from './TopUtilityBar'

export function MainHeader({ categories }: { categories: Category[] }) {
  return (
    <>
      <section
        aria-label="Ապրանքանիշ և առաքման հասցե"
        className="sticky top-0 z-[45] bg-gradient-to-r from-[#22DA84] via-[#16C270] to-[#0EA65D] py-2 text-white shadow-[0_4px_14px_-4px_rgba(14,159,90,0.35)] min-[576px]:hidden"
      >
        <div className="container-pm flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BrandLogo onGradient />
          </div>
          <div className="flex items-center gap-1.5 min-[360px]:gap-2">
            <HeaderLocationButton variant="mobile" />
            <CategoryMegaMenu categories={categories} compact />
          </div>
        </div>
      </section>

      <header className="relative z-[42] bg-gradient-to-r from-[#22DA84] via-[#16C270] to-[#0EA65D] text-white min-[576px]:sticky min-[576px]:top-0 min-[576px]:z-40 min-[576px]:shadow-[0_6px_20px_-6px_rgba(14,159,90,0.38)]">
        <TopUtilityBar />
        <div className="container-pm flex flex-wrap items-center justify-between gap-3 py-2.5 min-[576px]:h-[74px] min-[576px]:flex-nowrap min-[576px]:gap-4 min-[576px]:py-0 lg:gap-5">
          <div className="hidden shrink-0 items-center gap-3.5 min-[576px]:flex lg:gap-4">
            <BrandLogo onGradient />
            <CategoryMegaMenu categories={categories} />
          </div>

          <HeaderSearchBar categories={categories} />

          <div className="order-2 hidden shrink-0 items-center gap-4 min-[576px]:flex lg:order-3 lg:gap-6">
            <HeaderLocationButton variant="desktop" />
            <HeaderWishlistLink />
            <HeaderCartLink />
          </div>
        </div>
      </header>
    </>
  )
}
