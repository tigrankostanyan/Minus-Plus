import type { Category } from '~/types/shop'
import { BrandLogo } from './BrandLogo'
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
        className="sticky top-0 z-[45] border-b border-[#ECECEC]/90 bg-white/[0.97] py-2 shadow-[0_1px_6px_rgba(37,61,78,0.03)] min-[576px]:hidden"
      >
        <div className="container-pm flex items-center justify-between gap-2">
          <BrandLogo />
          <HeaderLocationButton variant="mobile" />
        </div>
      </section>

      <header className="relative z-[42] border-b border-[#ECECEC] bg-white min-[576px]:z-40">
        <TopUtilityBar />
        <div className="container-pm flex flex-wrap items-center justify-between gap-2.5 py-2.5 sm:gap-4 min-[576px]:py-3.5 lg:gap-6 xl:gap-8">
          <div className="hidden min-[576px]:block">
            <BrandLogo />
          </div>

          <HeaderSearchBar categories={categories} />

          <div className="order-2 hidden shrink-0 items-center gap-1.5 min-[576px]:flex sm:gap-2.5 lg:order-3">
            <HeaderLocationButton variant="desktop" />
            <HeaderWishlistLink />
            <HeaderCartLink />
          </div>
        </div>
      </header>
    </>
  )
}
