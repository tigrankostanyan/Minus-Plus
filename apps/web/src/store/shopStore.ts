import type { Product, StoreContact } from '~/types/shop'
import { resolveCartItems } from '~/utils/cartHelpers'
import {
  CART_KEY,
  LOCATION_KEY,
  STOCK_KEY,
  WISHLIST_KEY,
  readStorage,
  writeStorage,
} from '~/utils/stockStorage'
import { createShopActions } from './shopActions'
import { sanitizeStoredCart, sanitizeWishlist, toPersistedCartEntries } from './shopPersistence'
import { createShopProductCache } from './shopProductCache'
import { buildShopSnapshot, type SnapshotOverrides } from './shopSnapshot'
import { createShopSync } from './shopSync'
import {
  DEFAULT_DELIVERY_RULES,
  EMPTY_STOCK_OVERRIDES,
  INITIAL_SNAPSHOT,
  type DeliveryRules,
  type ShopActions,
  type ShopSnapshot,
  type ToastBridge,
} from './shopTypes'

export type {
  PlaceOrderInput,
  ShopActions,
  ShopSnapshot,
  SyncStatus,
} from './shopTypes'

const listeners = new Set<() => void>()

let currentSnapshot: ShopSnapshot = INITIAL_SNAPSHOT
let hydrated = false
let toastBridge: ToastBridge | null = null
let deliveryRules: DeliveryRules = DEFAULT_DELIVERY_RULES
let defaultDistrictFromServer = ''
let allowedDistrictsFromServer: string[] = []

function emitChange() {
  for (const listener of listeners) {
    listener()
  }
}

function updateSnapshot(next: ShopSnapshot) {
  currentSnapshot = next
  emitChange()
}

function persist(key: string, value: unknown) {
  if (hydrated) {
    writeStorage(key, value)
  }
}

function isProductPinned(id: string): boolean {
  if (currentSnapshot.wishlistSet.has(id)) return true
  return currentSnapshot.cartQuantityByProductId.has(id)
}

const productCache = createShopProductCache(isProductPinned)

function buildSnapshot(overrides: SnapshotOverrides = {}): ShopSnapshot {
  return buildShopSnapshot(
    currentSnapshot,
    productCache.cache,
    deliveryRules,
    productCache.resolveWishlistProducts,
    overrides,
  )
}

const { syncCartFromServer, syncWishlistFromServer } = createShopSync({
  isHydrated: () => hydrated,
  getSnapshot: () => currentSnapshot,
  updateSnapshot,
  buildSnapshot,
  persist,
  productCache,
})

function configureFromContact(contact: StoreContact | null) {
  if (typeof window === 'undefined' || !contact) return
  const current = currentSnapshot.deliveryDistrict
  const allowedDistricts = Array.isArray(contact.deliveryDistricts)
    ? contact.deliveryDistricts
    : []
  allowedDistrictsFromServer = allowedDistricts
  const isCurrentValid =
    Boolean(current) && (allowedDistricts.length === 0 || allowedDistricts.includes(current))
  const nextDistrict = isCurrentValid ? current : contact.defaultDeliveryDistrict || ''

  if (current && !isCurrentValid && hydrated) {
    writeStorage(LOCATION_KEY, nextDistrict)
  }

  if (
    deliveryRules.freeDeliveryThreshold === contact.freeDeliveryThreshold &&
    deliveryRules.deliveryFee === contact.deliveryFee &&
    defaultDistrictFromServer === contact.defaultDeliveryDistrict &&
    currentSnapshot.deliveryDistrict === nextDistrict
  ) {
    return
  }

  deliveryRules = {
    freeDeliveryThreshold: contact.freeDeliveryThreshold,
    deliveryFee: contact.deliveryFee,
  }
  defaultDistrictFromServer = contact.defaultDeliveryDistrict

  if (!hydrated) {
    return
  }

  updateSnapshot(buildSnapshot({ deliveryDistrict: nextDistrict }))
}

function seedProductCache(products: Product[]) {
  if (typeof window === 'undefined') return
  if (!Array.isArray(products) || products.length === 0) return
  productCache.cacheProducts(products)
}

function hydrate() {
  if (typeof window === 'undefined' || hydrated) return
  const { entries: cartEntries, migrated: cartMigrated } = sanitizeStoredCart(
    readStorage<unknown>(CART_KEY, []),
  )
  const { ids: wishlist, cleaned: wishlistCleaned } = sanitizeWishlist(
    readStorage<unknown>(WISHLIST_KEY, []),
  )
  try {
    if (localStorage.getItem(STOCK_KEY) !== null) {
      localStorage.removeItem(STOCK_KEY)
    }
  } catch {
    // Ignore storage errors.
  }
  const stockOverrides = hydrated ? currentSnapshot.stockOverrides : EMPTY_STOCK_OVERRIDES
  const rawLocation = readStorage<unknown>(LOCATION_KEY, '')
  const storedLocation = typeof rawLocation === 'string' ? rawLocation.trim() : ''
  const isStoredLocationValid =
    Boolean(storedLocation) &&
    (allowedDistrictsFromServer.length === 0 || allowedDistrictsFromServer.includes(storedLocation))
  const deliveryDistrict = isStoredLocationValid ? storedLocation : defaultDistrictFromServer

  hydrated = true

  if (storedLocation && !isStoredLocationValid) {
    writeStorage(LOCATION_KEY, deliveryDistrict)
  }
  if (cartMigrated) {
    writeStorage(CART_KEY, toPersistedCartEntries(cartEntries, productCache.cache))
  }
  if (wishlistCleaned) {
    writeStorage(WISHLIST_KEY, wishlist)
  }

  updateSnapshot(
    buildSnapshot({
      hydrated: true,
      cartEntries,
      cartSyncStatus: cartEntries.length > 0 ? 'loading' : 'ready',
      wishlist,
      wishlistSyncStatus: wishlist.length > 0 ? 'idle' : 'ready',
      stockOverrides,
      deliveryDistrict,
    }),
  )

  if (cartEntries.length > 0) {
    void syncCartFromServer()
  }
}

function syncFromStorageKey(key: string | null) {
  if (typeof window === 'undefined') return
  const isTabHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden'
  const syncAll = key === null
  let changed = false
  let cartNeedsFetch = false
  let wishlistNeedsFetch = false

  let { cartEntries, wishlist, stockOverrides, deliveryDistrict } = currentSnapshot
  let cartSyncStatus = currentSnapshot.cartSyncStatus
  let wishlistSyncStatus = currentSnapshot.wishlistSyncStatus

  if (syncAll || key === CART_KEY) {
    const sanitized = sanitizeStoredCart(readStorage<unknown>(CART_KEY, []))
    cartEntries = sanitized.entries
    cartNeedsFetch = !isTabHidden && cartEntries.some((entry) => !productCache.hasFresh(entry.id))
    cartSyncStatus =
      cartEntries.length === 0 ? 'ready' : cartNeedsFetch ? 'loading' : isTabHidden ? 'idle' : 'ready'
    changed = true
  }
  if (syncAll || key === WISHLIST_KEY) {
    const sanitized = sanitizeWishlist(readStorage<unknown>(WISHLIST_KEY, []))
    wishlist = sanitized.ids
    wishlistNeedsFetch =
      !isTabHidden &&
      wishlist.length > 0 &&
      currentSnapshot.wishlistSyncStatus !== 'idle' &&
      wishlist.some((id) => !productCache.hasFresh(id))
    if (wishlist.length === 0) {
      wishlistSyncStatus = 'ready'
    } else if (wishlistNeedsFetch) {
      wishlistSyncStatus = 'loading'
    }
    changed = true
  }
  if (syncAll || key === LOCATION_KEY) {
    const rawLocation = readStorage<unknown>(LOCATION_KEY, '')
    const storedLocation = typeof rawLocation === 'string' ? rawLocation.trim() : ''
    deliveryDistrict = storedLocation || defaultDistrictFromServer
    changed = true
  }

  if (!changed) return

  updateSnapshot(
    buildSnapshot({
      cartEntries,
      cartSyncStatus,
      wishlist,
      wishlistSyncStatus,
      stockOverrides,
      deliveryDistrict,
    }),
  )

  if (cartNeedsFetch) {
    void syncCartFromServer()
  }
  if (wishlistNeedsFetch) {
    void syncWishlistFromServer()
  }
}

const actions: ShopActions = createShopActions({
  getSnapshot: () => currentSnapshot,
  updateSnapshot,
  persist,
  getToastBridge: () => toastBridge,
  getDeliveryRules: () => deliveryRules,
  cacheProducts: productCache.cacheProducts,
  getProductCache: () => productCache.cache,
  resolveCart: (entries) => resolveCartItems(entries, productCache.cache, currentSnapshot.cart),
  resolveWishlist: productCache.resolveWishlistProducts,
})

export const shopStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  getSnapshot(): ShopSnapshot {
    return currentSnapshot
  },
  getServerSnapshot(): ShopSnapshot {
    return INITIAL_SNAPSHOT
  },
  setToastBridge(bridge: ToastBridge | null) {
    toastBridge = bridge
  },
  configureFromContact,
  seedProductCache,
  hydrate,
  syncFromStorageKey,
  syncCartFromServer,
  syncWishlistFromServer,
  actions,
}
