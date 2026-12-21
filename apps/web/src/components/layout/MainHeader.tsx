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
        className="sticky top-0 z-[45] border-b border-[#EBEBEB] bg-white/[0.98] py-2 shadow-[0_2px_8px_rgba(26,36,51,0.06)] min-[576px]:hidden"
      >
        <div className="container-pm flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BrandLogo />
          </div>
          <HeaderLocationButton variant="mobile" />
        </div>
      </section>

      <header className="relative z-[42] bg-white min-[576px]:sticky min-[576px]:top-0 min-[576px]:z-40 min-[576px]:shadow-[0_4px_10px_rgba(26,36,51,0.07)]">
        <TopUtilityBar />
        <div className="container-pm flex flex-wrap items-center justify-between gap-3 py-2.5 min-[576px]:h-[76px] min-[576px]:flex-nowrap min-[576px]:gap-5 min-[576px]:py-0 lg:gap-7">
          <div className="hidden shrink-0 items-center gap-5 min-[576px]:flex lg:gap-7">
            <BrandLogo />
            <CategoryMegaMenu categories={categories} />
          </div>

          <HeaderSearchBar categories={categories} />

          <div className="order-2 hidden shrink-0 items-center gap-5 min-[576px]:flex lg:order-3 lg:gap-7">
            <HeaderLocationButton variant="desktop" />
            <HeaderWishlistLink />
            <HeaderCartLink />
          </div>
        </div>
      </header>
    </>
  )
}
