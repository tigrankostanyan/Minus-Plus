import { fetchProductsByIds } from '~/services/productService'
import { toPersistedCartEntries } from './shopPersistence'
import { CART_KEY, WISHLIST_KEY } from '~/utils/stockStorage'
import { clearStockOverridesForProducts, type ShopProductCache } from './shopProductCache'
import type { SnapshotOverrides } from './shopSnapshot'
import { reconcileSyncedCartEntries, reconcileSyncedWishlist } from './shopSyncReconcile'
import { EMPTY_CART_ENTRIES, EMPTY_WISHLIST, type ShopSnapshot } from './shopTypes'

interface InFlightSync {
  reqId: number
  idsKey: string
  force: boolean
  startedAt: number
  promise: Promise<void>
}

export interface ShopSyncDeps {
  isHydrated: () => boolean
  getSnapshot: () => ShopSnapshot
  updateSnapshot: (next: ShopSnapshot) => void
  buildSnapshot: (overrides?: SnapshotOverrides) => ShopSnapshot
  persist: (key: string, value: unknown) => void
  productCache: ShopProductCache
}

export function createShopSync({
  isHydrated,
  getSnapshot,
  updateSnapshot,
  buildSnapshot,
  persist,
  productCache,
}: ShopSyncDeps) {
  let cartAbortController: AbortController | null = null
  let cartSyncRequestId = 0
  let inFlightCartSync: InFlightSync | null = null

  let wishlistAbortController: AbortController | null = null
  let wishlistSyncRequestId = 0
  let inFlightWishlistSync: InFlightSync | null = null

  async function syncCartFromServer({ force = false }: { force?: boolean } = {}): Promise<void> {
    if (typeof window === 'undefined' || !isHydrated()) return
    const snapshot = getSnapshot()
    const entries = snapshot.cartEntries

    if (entries.length === 0) {
      cartAbortController?.abort()
      cartAbortController = null
      inFlightCartSync = null
      cartSyncRequestId += 1
      if (snapshot.cartSyncStatus !== 'ready' || snapshot.cart.length > 0) {
        updateSnapshot(
          buildSnapshot({
            cartEntries: EMPTY_CART_ENTRIES,
            cartSyncStatus: 'ready',
          }),
        )
      }
      return
    }

    const requestedIds = Array.from(new Set(entries.map((entry) => entry.id)))
    const idsKey = requestedIds.join(',')

    if (!force && requestedIds.every((id) => productCache.hasFresh(id))) {
      // Cancel any orphaned in-flight sync so a stale failure cannot overwrite 'ready'.
      if (cartAbortController) {
        cartAbortController.abort()
        cartAbortController = null
        inFlightCartSync = null
        cartSyncRequestId += 1
      }
      if (snapshot.cartSyncStatus !== 'ready') {
        updateSnapshot(buildSnapshot({ cartSyncStatus: 'ready' }))
      }
      return
    }

    if (
      inFlightCartSync &&
      inFlightCartSync.idsKey === idsKey &&
      (!force || inFlightCartSync.force || Date.now() - inFlightCartSync.startedAt < 2000)
    ) {
      return inFlightCartSync.promise
    }

    cartAbortController?.abort()
    const controller = new AbortController()
    cartAbortController = controller
    const reqId = ++cartSyncRequestId

    if (snapshot.cartSyncStatus !== 'loading') {
      updateSnapshot(buildSnapshot({ cartSyncStatus: 'loading' }))
    }

    const promise = (async () => {
      try {
        const products = await fetchProductsByIds(requestedIds, controller.signal)
        if (controller.signal.aborted || reqId !== cartSyncRequestId) return

        if (products === null) {
          updateSnapshot(buildSnapshot({ cartSyncStatus: 'error' }))
          return
        }

        productCache.cacheProducts(products)
        const latest = getSnapshot()
        const { nextOverrides } = clearStockOverridesForProducts(
          latest.stockOverrides,
          products,
          requestedIds,
        )
        const { nextEntries, entriesChanged } = reconcileSyncedCartEntries(
          latest.cartEntries,
          requestedIds,
          products,
        )

        const needsDbIdUpgrade = requestedIds.some((id) => !/^\d+$/.test(id))
        if (entriesChanged || needsDbIdUpgrade) {
          persist(CART_KEY, toPersistedCartEntries(nextEntries, productCache.cache))
        }

        updateSnapshot(
          buildSnapshot({
            cartEntries: entriesChanged ? nextEntries : latest.cartEntries,
            stockOverrides: nextOverrides,
            cartSyncStatus: 'ready',
          }),
        )
      } finally {
        if (inFlightCartSync?.reqId === reqId) {
          inFlightCartSync = null
        }
        if (cartAbortController === controller) {
          cartAbortController = null
        }
      }
    })()

    inFlightCartSync = { reqId, idsKey, force, startedAt: Date.now(), promise }
    return promise
  }

  async function syncWishlistFromServer({
    force = false,
  }: { force?: boolean } = {}): Promise<void> {
    if (typeof window === 'undefined' || !isHydrated()) return
    const snapshot = getSnapshot()
    const wishlistIds = snapshot.wishlist

    if (wishlistIds.length === 0) {
      wishlistAbortController?.abort()
      wishlistAbortController = null
      inFlightWishlistSync = null
      wishlistSyncRequestId += 1
      if (snapshot.wishlistSyncStatus !== 'ready' || snapshot.wishlistProducts.length > 0) {
        updateSnapshot(
          buildSnapshot({
            wishlist: EMPTY_WISHLIST,
            wishlistSyncStatus: 'ready',
          }),
        )
      }
      return
    }

    const requestedIds = Array.from(new Set(wishlistIds))
    const idsKey = requestedIds.join(',')

    if (!force && requestedIds.every((id) => productCache.hasFresh(id))) {
      if (wishlistAbortController) {
        wishlistAbortController.abort()
        wishlistAbortController = null
        inFlightWishlistSync = null
        wishlistSyncRequestId += 1
      }
      if (snapshot.wishlistSyncStatus !== 'ready') {
        updateSnapshot(buildSnapshot({ wishlistSyncStatus: 'ready' }))
      }
      return
    }

    if (
      inFlightWishlistSync &&
      inFlightWishlistSync.idsKey === idsKey &&
      (!force || inFlightWishlistSync.force || Date.now() - inFlightWishlistSync.startedAt < 2000)
    ) {
      return inFlightWishlistSync.promise
    }

    wishlistAbortController?.abort()
    const controller = new AbortController()
    wishlistAbortController = controller
    const reqId = ++wishlistSyncRequestId

    if (snapshot.wishlistSyncStatus !== 'loading') {
      updateSnapshot(buildSnapshot({ wishlistSyncStatus: 'loading' }))
    }

    const promise = (async () => {
      try {
        const products = await fetchProductsByIds(requestedIds, controller.signal)
        if (controller.signal.aborted || reqId !== wishlistSyncRequestId) return

        if (products === null) {
          updateSnapshot(buildSnapshot({ wishlistSyncStatus: 'error' }))
          return
        }

        productCache.cacheProducts(products)
        const latest = getSnapshot()
        const { nextOverrides } = clearStockOverridesForProducts(
          latest.stockOverrides,
          products,
          requestedIds,
        )
        const { finalWishlist, wishlistChanged } = reconcileSyncedWishlist(
          latest.wishlist,
          requestedIds,
          products,
        )

        if (wishlistChanged) {
          persist(WISHLIST_KEY, finalWishlist)
        }

        updateSnapshot(
          buildSnapshot({
            wishlist: wishlistChanged ? finalWishlist : latest.wishlist,
            stockOverrides: nextOverrides,
            wishlistSyncStatus: 'ready',
          }),
        )
      } finally {
        if (inFlightWishlistSync?.reqId === reqId) {
          inFlightWishlistSync = null
        }
        if (wishlistAbortController === controller) {
          wishlistAbortController = null
        }
      }
    })()

    inFlightWishlistSync = { reqId, idsKey, force, startedAt: Date.now(), promise }
    return promise
  }

  return {
    syncCartFromServer,
    syncWishlistFromServer,
  }
}
