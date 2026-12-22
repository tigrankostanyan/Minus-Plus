import { useEffect, useRef, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { AlertCircle, Heart, RefreshCw, ShoppingCart, Trash2 } from 'lucide-react'
import { ProductCard } from '~/components/product/ProductCard'
import { WishlistItemRow } from '~/components/wishlist/WishlistItemRow'
import {
  useShopActions,
  useShopHydrated,
  useWishlistCount,
  useWishlistIdsKey,
  useWishlistProducts,
  useWishlistSyncStatus,
} from '~/hooks/useShopStore'
import { shopStore } from '~/store/shopStore'
import { buildCanonicalUrl } from '~/utils/canonical'

export const Route = createFileRoute('/wishlist')({
  head: () => ({
    meta: [
      { title: 'Նախընտրած ապրանքներ | Plus-Minus' },
      {
        name: 'description',
        content: 'Ձեր պահպանված նախընտրած ապրանքները Plus-Minus առցանց սուպերմարկետում։',
      },
    ],
    links: [
      { rel: 'canonical', href: buildCanonicalUrl('/wishlist') },
    ],
  }),
  component: WishlistPage,
})

function WishlistLoadingSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Բեռնվում են նախընտրած ապրանքները">
      <div className="space-y-2.5 sm:hidden">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="flex animate-pulse items-center gap-3 rounded-2xl border border-[#F0F2F1] bg-white p-3"
          >
            <div className="h-[72px] w-[72px] shrink-0 rounded-2xl bg-gray-100" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-3/4 rounded-md bg-gray-100" />
              <div className="h-3 w-1/2 rounded-md bg-gray-100" />
              <div className="flex items-center justify-between pt-1">
                <div className="h-4 w-16 rounded-md bg-gray-100" />
                <div className="h-7 w-7 rounded-full bg-gray-100" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden gap-4 sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {[0, 1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="animate-pulse space-y-3 rounded-2xl border border-[#ECECEC] bg-white p-3.5"
          >
            <div className="aspect-4/3 w-full rounded-xl bg-gray-100" />
            <div className="h-3 w-1/2 rounded-md bg-gray-100" />
            <div className="h-4 w-5/6 rounded-md bg-gray-100" />
            <div className="flex items-center justify-between pt-2">
              <div className="h-4 w-16 rounded-md bg-gray-100" />
              <div className="h-8 w-24 rounded-xl bg-gray-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function WishlistPage() {
  const hydrated = useShopHydrated()
  const favoriteProducts = useWishlistProducts()
  const wishlistCount = useWishlistCount()
  const wishlistIdsKey = useWishlistIdsKey()
  const syncStatus = useWishlistSyncStatus()
  const { addMultipleToCart, clearWishlist } = useShopActions()
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null)
  const [isDesktop, setIsDesktop] = useState<boolean | null>(null)
  const hasInitialSyncRef = useRef(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(min-width: 640px)')
    const sync = () => setIsDesktop(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    const force = !hasInitialSyncRef.current
    hasInitialSyncRef.current = true
    void shopStore.syncWishlistFromServer({ force })
  }, [hydrated, wishlistIdsKey])

  const isLoading =
    !hydrated ||
    (wishlistCount > 0 &&
      (syncStatus === 'idle' || syncStatus === 'loading') &&
      favoriteProducts.length === 0)
  const isError =
    hydrated && wishlistCount > 0 && syncStatus === 'error' && favoriteProducts.length === 0
  const isPartialSyncError =
    hydrated &&
    syncStatus === 'error' &&
    favoriteProducts.length > 0 &&
    favoriteProducts.length < wishlistCount

  const handleAddAll = () => {
    addMultipleToCart(favoriteProducts)
  }

  return (
    <div className="container-pm py-6 sm:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-[#1E2F3B] sm:text-2xl md:text-3xl">
            Նախընտրած ապրանքներ
          </h1>
          <p className="mt-1 text-sm text-[#47525A]">
            Պահպանված է <strong className="text-[#0E9F5A]">{wishlistCount}</strong> ապրանք
            {favoriteProducts.length > 0 && (
              <span className="ml-2 text-xs text-[#47525A] sm:hidden">
                · Սահեցրեք ձախ՝ ջնջելու համար
              </span>
            )}
          </p>
        </div>

        {favoriteProducts.length > 0 && (
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleAddAll}
              className="btn-primary px-4 py-2 text-xs"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>Ավելացնել բոլորը զամբյուղ</span>
            </button>
            <button
              type="button"
              onClick={clearWishlist}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#ECECEC] bg-white px-3.5 py-2 text-xs font-semibold text-[#47525A] transition-colors hover:border-rose-200 hover:bg-rose-50/50 hover:text-rose-500"
            >
              <Trash2 className="h-4 w-4" />
              <span>Մաքրել ցուցակը</span>
            </button>
          </div>
        )}
      </div>

      {isLoading ? (
        <WishlistLoadingSkeleton />
      ) : isError ? (
        <div className="rounded-3xl border border-rose-200 bg-white px-4 py-14 text-center sm:px-6 sm:py-16">
          <AlertCircle className="mx-auto h-14 w-14 text-rose-500" />
          <h2 className="mt-4 text-xl font-extrabold text-[#253D4E]">
            Չհաջողվեց բեռնել նախընտրած ապրանքները սերվերից
          </h2>
          <p className="mt-2 text-sm text-[#47525A]">
            Ստուգեք ինտերնետ կապը և փորձեք կրկին թարմացնել ցանկը։
          </p>
          <button
            type="button"
            onClick={() => void shopStore.syncWishlistFromServer({ force: true })}
            className="btn-primary mt-6 px-6 py-3 text-sm"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Կրկին փորձել</span>
          </button>
        </div>
      ) : favoriteProducts.length === 0 ? (
        <div className="rounded-3xl border border-[#ECECEC] bg-white px-4 py-14 text-center sm:px-6 sm:py-16">
          <Heart className="mx-auto h-14 w-14 text-[#0E9F5A]" />
          <h2 className="mt-4 text-xl font-extrabold text-[#253D4E]">
            Նախընտրած ապրանքներ դեռ չկան
          </h2>
          <p className="mt-2 text-sm text-[#47525A]">
            Սեղմեք սրտիկի նշանին ցանկացած ապրանքի վրա՝ այն այստեղ արագ գտնելու համար։
          </p>
          <Link to="/shop" className="btn-primary mt-6 px-6 py-3 text-sm">
            Դիտել ապրանքները
          </Link>
        </div>
      ) : (
        <>
          {isPartialSyncError && (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900"
            >
              <span>Նախընտրած որոշ ապրանքներ չհաջողվեց բեռնել սերվերից։</span>
              <button
                type="button"
                onClick={() => void shopStore.syncWishlistFromServer({ force: true })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Թարմացնել</span>
              </button>
            </div>
          )}

          {isDesktop !== true && (
            <div className="space-y-2.5 sm:hidden">
              {favoriteProducts.map((product) => (
                <WishlistItemRow
                  key={product.id}
                  product={product}
                  swipeOpen={openSwipeId === product.id}
                  onSwipeOpenChange={(open) => setOpenSwipeId(open ? product.id : null)}
                />
              ))}
            </div>
          )}

          {isDesktop !== false && (
            <div className="hidden gap-4 sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {favoriteProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
