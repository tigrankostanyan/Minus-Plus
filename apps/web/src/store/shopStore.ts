import { fetchProductsByIds } from '~/services/productService'
import type {
  CartItem,
  Product,
  StoredCartItem,
  StoreContact,
} from '~/types/shop'
import {
  buildStoredCartPackQuantityMap,
  buildStoredCartQuantityMap,
  computeCartTotals,
  computeEffectiveCartLineQuantities,
  resolveCartItems,
  toStoredCartEntries,
} from '~/utils/cartHelpers'
import {
  CART_KEY,
  LOCATION_KEY,
  STOCK_KEY,
  WISHLIST_KEY,
  readStorage,
  writeStorage,
} from '~/utils/stockStorage'
import { createShopActions } from './shopActions'
import {
  DEFAULT_DELIVERY_RULES,
  EMPTY_CART,
  EMPTY_CART_ENTRIES,
  EMPTY_PRODUCTS,
  EMPTY_QUANTITY_MAP,
  EMPTY_STOCK_OVERRIDES,
  EMPTY_WISHLIST,
  EMPTY_WISHLIST_SET,
  INITIAL_SNAPSHOT,
  ZERO_TOTALS,
  type DeliveryRules,
  type ShopActions,
  type ShopSnapshot,
  type SyncStatus,
  type ToastBridge,
} from './shopTypes'

export type {
  PlaceOrderInput,
  ShopActions,
  ShopSnapshot,
  SyncStatus,
} from './shopTypes'

const MAX_PRODUCT_CACHE = 400
const PRODUCT_CACHE_TTL_MS = 60_000

const listeners = new Set<() => void>()
const productCache = new Map<string, Product>()
const productCacheCachedAt = new Map<string, number>()

let currentSnapshot: ShopSnapshot = INITIAL_SNAPSHOT
let hydrated = false
let toastBridge: ToastBridge | null = null
let deliveryRules: DeliveryRules = DEFAULT_DELIVERY_RULES
let defaultDistrictFromServer = ''
let allowedDistrictsFromServer: string[] = []

let cartAbortController: AbortController | null = null
let cartSyncRequestId = 0
let inFlightCartSync: {
  reqId: number
  idsKey: string
  force: boolean
  startedAt: number
  promise: Promise<void>
} | null = null

let wishlistAbortController: AbortController | null = null
let wishlistSyncRequestId = 0
let inFlightWishlistSync: {
  reqId: number
  idsKey: string
  force: boolean
  startedAt: number
  promise: Promise<void>
} | null = null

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

function hasFreshCachedProduct(id: string, now = Date.now()): boolean {
  if (!productCache.has(id)) return false
  const cachedAt = productCacheCachedAt.get(id) ?? 0
  return now - cachedAt < PRODUCT_CACHE_TTL_MS
}

function evictProductCacheIfNeeded() {
  if (productCache.size <= MAX_PRODUCT_CACHE) return
  for (const key of productCache.keys()) {
    if (productCache.size <= MAX_PRODUCT_CACHE) break
    if (isProductPinned(key)) continue
    productCache.delete(key)
    productCacheCachedAt.delete(key)
  }
}

function cacheProducts(products: Product[], options?: { synthetic?: boolean }) {
  const now = Date.now()
  for (const product of products) {
    if (!product?.id) continue
    const existing = productCache.get(product.id)
    const isSynthetic =
      Boolean(options?.synthetic) || (product.category === 'all' && !product.categoryLabel)
    if (isSynthetic && existing) {
      continue
    }
    const merged: Product =
      existing && !product.description && existing.description
        ? {
            ...product,
            description: existing.description,
            specs:
              product.specs?.weight || product.specs?.origin || product.specs?.shelfLife || product.specs?.storage
                ? product.specs
                : existing.specs,
          }
        : product
    // Refresh insertion order for LRU eviction
    productCache.delete(product.id)
    productCache.set(product.id, merged)
    productCacheCachedAt.set(product.id, now)
  }
  evictProductCacheIfNeeded()
}

function resolveWishlistProducts(ids: string[]): Product[] {
  if (ids.length === 0) return EMPTY_PRODUCTS
  const items: Product[] = []
  for (const id of ids) {
    const product = productCache.get(id)
    if (product) items.push(product)
  }
  return items.length > 0 ? items : EMPTY_PRODUCTS
}

function areCartItemsEqual(a: CartItem[], b: CartItem[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].product !== b[i].product ||
      a[i].quantity !== b[i].quantity ||
      a[i].selectedPack !== b[i].selectedPack
    ) {
      return false
    }
  }
  return true
}

function areProductArraysEqual(a: Product[], b: Product[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

function sanitizeStoredCart(raw: unknown): { entries: StoredCartItem[]; migrated: boolean } {
  if (!Array.isArray(raw)) {
    return { entries: EMPTY_CART_ENTRIES, migrated: raw !== null && raw !== undefined }
  }

  let migrated = false
  const byKey = new Map<string, StoredCartItem>()

  for (const rawItem of raw) {
    if (!rawItem || typeof rawItem !== 'object') {
      migrated = true
      continue
    }

    const record = rawItem as Record<string, unknown>
    let id = ''
    if (typeof record.id === 'string') {
      id = record.id.trim()
      if (id !== record.id) migrated = true
    } else if (typeof record.id === 'number' && Number.isSafeInteger(record.id) && record.id > 0) {
      id = String(record.id)
      migrated = true
    } else if (
      record.product &&
      typeof record.product === 'object' &&
      typeof (record.product as Record<string, unknown>).id === 'string'
    ) {
      id = ((record.product as Record<string, unknown>).id as string).trim()
      migrated = true
    }

    const rawQty = record.quantity
    if (
      !id ||
      typeof rawQty !== 'number' ||
      !Number.isFinite(rawQty) ||
      rawQty <= 0
    ) {
      migrated = true
      continue
    }

    const qty = Math.floor(rawQty)
    if (qty <= 0) {
      migrated = true
      continue
    }
    if (qty !== rawQty) migrated = true

    const selectedPack =
      typeof record.selectedPack === 'string' && record.selectedPack.trim()
        ? record.selectedPack.trim()
        : undefined
    if (record.selectedPack !== undefined && selectedPack !== record.selectedPack) {
      migrated = true
    }

    const keys = Object.keys(record)
    const allowedCount = selectedPack !== undefined ? 3 : 2
    if (keys.length !== allowedCount || !('id' in record) || !('quantity' in record)) {
      migrated = true
    }

    const dedupeKey = `${id}::${selectedPack ?? ''}`
    const existing = byKey.get(dedupeKey)
    if (existing) {
      migrated = true
      existing.quantity += qty
    } else {
      byKey.set(dedupeKey, {
        id,
        quantity: qty,
        ...(selectedPack ? { selectedPack } : {}),
      })
    }
  }

  if (byKey.size === 0) {
    return { entries: EMPTY_CART_ENTRIES, migrated: migrated || raw.length > 0 }
  }

  const entries = Array.from(byKey.values())
  return { entries, migrated }
}

function sanitizeWishlist(raw: unknown): { ids: string[]; cleaned: boolean } {
  if (!Array.isArray(raw)) {
    return { ids: EMPTY_WISHLIST, cleaned: raw !== null && raw !== undefined }
  }

  let cleaned = false
  const seen = new Set<string>()
  const ids: string[] = []

  for (const item of raw) {
    if (typeof item !== 'string') {
      cleaned = true
      continue
    }
    const id = item.trim()
    if (!id) {
      cleaned = true
      continue
    }
    if (id !== item || seen.has(id)) {
      cleaned = true
    }
    if (!seen.has(id)) {
      seen.add(id)
      ids.push(id)
    }
  }

  return { ids: ids.length > 0 ? ids : EMPTY_WISHLIST, cleaned }
}

function computeTotals(
  cart: CartItem[],
  stockOverrides: Record<string, number>,
  pendingEntries?: StoredCartItem[],
) {
  if (cart.length === 0 && (!pendingEntries || pendingEntries.length === 0)) {
    return ZERO_TOTALS
  }
  return computeCartTotals(
    cart,
    stockOverrides,
    deliveryRules.freeDeliveryThreshold,
    deliveryRules.deliveryFee,
    pendingEntries,
  )
}

function buildSnapshot(
  overrides: Partial<ShopSnapshot> & {
    cartEntries?: StoredCartItem[]
    wishlist?: string[]
    stockOverrides?: Record<string, number>
    cartSyncStatus?: SyncStatus
    wishlistSyncStatus?: SyncStatus
  } = {},
): ShopSnapshot {
  const prev = currentSnapshot
  const nextEntries = overrides.cartEntries ?? prev.cartEntries
  const nextWishlist = overrides.wishlist ?? prev.wishlist
  const nextStockOverrides = overrides.stockOverrides ?? prev.stockOverrides
  const nextCartSyncStatus = overrides.cartSyncStatus ?? prev.cartSyncStatus
  const nextWishlistSyncStatus = overrides.wishlistSyncStatus ?? prev.wishlistSyncStatus

  const rawCart =
    nextEntries.length > 0 ? resolveCartItems(nextEntries, productCache, prev.cart) : EMPTY_CART
  const cart = areCartItemsEqual(rawCart, prev.cart) ? prev.cart : rawCart

  const cartUnchanged =
    nextEntries === prev.cartEntries &&
    cart === prev.cart &&
    nextStockOverrides === prev.stockOverrides &&
    nextCartSyncStatus === prev.cartSyncStatus &&
    deliveryRules === prev.deliveryRules

  const cartQuantityByProductId =
    nextEntries.length === 0
      ? EMPTY_QUANTITY_MAP
      : nextEntries === prev.cartEntries && prev.cartQuantityByProductId !== EMPTY_QUANTITY_MAP
        ? prev.cartQuantityByProductId
        : buildStoredCartQuantityMap(nextEntries)

  const cartQuantityByPackKey =
    nextEntries.length === 0
      ? EMPTY_QUANTITY_MAP
      : cartUnchanged && prev.cartQuantityByPackKey !== EMPTY_QUANTITY_MAP
        ? prev.cartQuantityByPackKey
        : buildStoredCartPackQuantityMap(nextEntries, productCache)

  const cartEffectiveQuantityByKey =
    cart.length === 0
      ? EMPTY_QUANTITY_MAP
      : cartUnchanged && prev.cartEffectiveQuantityByKey !== EMPTY_QUANTITY_MAP
        ? prev.cartEffectiveQuantityByKey
        : computeEffectiveCartLineQuantities(cart, nextStockOverrides)

  const cartIdsKey =
    nextEntries.length === 0
      ? ''
      : nextEntries === prev.cartEntries
        ? prev.cartIdsKey
        : nextEntries.map((entry) => entry.id).join(',')

  const totals = cartUnchanged
    ? prev.totals
    : computeTotals(
        cart,
        nextStockOverrides,
        nextCartSyncStatus === 'loading' ? nextEntries : undefined,
      )

  const wishlistSet =
    nextWishlist.length === 0
      ? EMPTY_WISHLIST_SET
      : nextWishlist === prev.wishlist && prev.wishlistSet !== EMPTY_WISHLIST_SET
        ? prev.wishlistSet
        : new Set(nextWishlist)

  const wishlistIdsKey = nextWishlist.length === 0 ? '' : nextWishlist.join(',')
  const rawWishlistProducts = resolveWishlistProducts(nextWishlist)
  const wishlistProducts = areProductArraysEqual(rawWishlistProducts, prev.wishlistProducts)
    ? prev.wishlistProducts
    : rawWishlistProducts

  return {
    hydrated: overrides.hydrated ?? prev.hydrated,
    cartEntries: nextEntries,
    cartIdsKey,
    cart,
    cartQuantityByProductId,
    cartQuantityByPackKey,
    cartEffectiveQuantityByKey,
    cartSyncStatus: nextCartSyncStatus,
    totals,
    deliveryRules,
    wishlist: nextWishlist,
    wishlistSet,
    wishlistIdsKey,
    wishlistProducts,
    wishlistSyncStatus: nextWishlistSyncStatus,
    stockOverrides: nextStockOverrides,
    deliveryDistrict: overrides.deliveryDistrict ?? prev.deliveryDistrict,
  }
}

function clearStockOverridesForProducts(
  stockOverrides: Record<string, number>,
  products: Product[],
  requestedIds: string[],
): { nextOverrides: Record<string, number>; changed: boolean } {
  let changed = false
  const next = { ...stockOverrides }

  for (const product of products) {
    if (product.id in next) {
      delete next[product.id]
      changed = true
    }
    if (product.dbId !== undefined && String(product.dbId) in next) {
      delete next[String(product.dbId)]
      changed = true
    }
  }
  for (const id of requestedIds) {
    if (id in next) {
      delete next[id]
      changed = true
    }
  }

  return changed ? { nextOverrides: next, changed: true } : { nextOverrides: stockOverrides, changed: false }
}

function buildProductLookupMap(products: Product[]): Map<string, Product> {
  const map = new Map<string, Product>()
  for (const product of products) {
    map.set(product.id, product)
    if (product.dbId !== undefined && product.dbId !== null) {
      map.set(String(product.dbId), product)
    }
  }
  return map
}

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

  updateSnapshot(
    buildSnapshot({
      deliveryDistrict: nextDistrict,
    }),
  )
}

function seedProductCache(products: Product[]) {
  if (typeof window === 'undefined') return
  if (!Array.isArray(products) || products.length === 0) return
  cacheProducts(products)
}

async function syncCartFromServer({ force = false }: { force?: boolean } = {}): Promise<void> {
  if (typeof window === 'undefined' || !hydrated) return
  const entries = currentSnapshot.cartEntries

  if (entries.length === 0) {
    cartAbortController?.abort()
    cartAbortController = null
    inFlightCartSync = null
    cartSyncRequestId += 1
    if (currentSnapshot.cartSyncStatus !== 'ready' || currentSnapshot.cart.length > 0) {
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

  if (!force && requestedIds.every((id) => hasFreshCachedProduct(id))) {
    // Cancel any orphaned in-flight sync so a stale failure cannot overwrite 'ready'
    if (cartAbortController) {
      cartAbortController.abort()
      cartAbortController = null
      inFlightCartSync = null
      cartSyncRequestId += 1
    }
    if (currentSnapshot.cartSyncStatus !== 'ready') {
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

  if (currentSnapshot.cartSyncStatus !== 'loading') {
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

      cacheProducts(products)
      const returnedByKey = buildProductLookupMap(products)
      const requestedSet = new Set(requestedIds)

      const { nextOverrides } = clearStockOverridesForProducts(
        currentSnapshot.stockOverrides,
        products,
        requestedIds,
      )

      // Prune ONLY verified-missing IDs from the snapshot captured after async resolution;
      // items added while this request was in flight are preserved untouched.
      const latestEntries = currentSnapshot.cartEntries
      const mergedByKey = new Map<string, StoredCartItem>()
      const remainingStockByProductId = new Map<string, number>()
      let entriesChanged = false

      for (const entry of latestEntries) {
        const packKey = entry.selectedPack ? entry.selectedPack.trim() : ''
        if (!requestedSet.has(entry.id)) {
          const key = `${entry.id}::${packKey}`
          const prev = mergedByKey.get(key)
          if (prev) {
            prev.quantity += entry.quantity
          } else {
            mergedByKey.set(key, {
              id: entry.id,
              quantity: entry.quantity,
              ...(packKey ? { selectedPack: packKey } : {}),
            })
          }
          continue
        }
        const match = returnedByKey.get(entry.id)
        if (!match) {
          entriesChanged = true
          continue
        }
        if (match.id !== entry.id) {
          entriesChanged = true
        }
        const resolvedPack =
          packKey && match.packOptions.includes(packKey) ? packKey : ''
        if (resolvedPack !== packKey) {
          entriesChanged = true
        }

        // Clamp stored quantity when live stock dropped (while keeping 0-stock items visible as deactivated)
        let clampedQty = entry.quantity
        if (match.stock > 0) {
          const remaining = remainingStockByProductId.has(match.id)
            ? remainingStockByProductId.get(match.id)!
            : match.stock
          if (remaining > 0) {
            clampedQty = Math.min(entry.quantity, remaining)
            remainingStockByProductId.set(match.id, Math.max(0, remaining - clampedQty))
            if (clampedQty !== entry.quantity) {
              entriesChanged = true
            }
          }
        }

        const key = `${match.id}::${resolvedPack}`
        const existing = mergedByKey.get(key)
        if (existing) {
          entriesChanged = true
          existing.quantity += clampedQty
        } else {
          mergedByKey.set(key, {
            id: match.id,
            quantity: clampedQty,
            ...(resolvedPack ? { selectedPack: resolvedPack } : {}),
          })
        }
      }

      const nextEntries: StoredCartItem[] =
        mergedByKey.size === 0 ? EMPTY_CART_ENTRIES : Array.from(mergedByKey.values())

      if (entriesChanged) {
        persist(CART_KEY, toStoredCartEntries(nextEntries))
      }

      updateSnapshot(
        buildSnapshot({
          cartEntries: entriesChanged ? nextEntries : latestEntries,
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

async function syncWishlistFromServer({ force = false }: { force?: boolean } = {}): Promise<void> {
  if (typeof window === 'undefined' || !hydrated) return
  const wishlistIds = currentSnapshot.wishlist

  if (wishlistIds.length === 0) {
    wishlistAbortController?.abort()
    wishlistAbortController = null
    inFlightWishlistSync = null
    wishlistSyncRequestId += 1
    if (
      currentSnapshot.wishlistSyncStatus !== 'ready' ||
      currentSnapshot.wishlistProducts.length > 0
    ) {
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

  if (!force && requestedIds.every((id) => hasFreshCachedProduct(id))) {
    if (wishlistAbortController) {
      wishlistAbortController.abort()
      wishlistAbortController = null
      inFlightWishlistSync = null
      wishlistSyncRequestId += 1
    }
    if (currentSnapshot.wishlistSyncStatus !== 'ready') {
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

  if (currentSnapshot.wishlistSyncStatus !== 'loading') {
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

      cacheProducts(products)
      const returnedByKey = buildProductLookupMap(products)
      const requestedSet = new Set(requestedIds)

      const { nextOverrides } = clearStockOverridesForProducts(
        currentSnapshot.stockOverrides,
        products,
        requestedIds,
      )

      const latestWishlist = currentSnapshot.wishlist
      const seen = new Set<string>()
      const nextWishlist: string[] = []
      let wishlistChanged = false

      for (const id of latestWishlist) {
        if (!requestedSet.has(id)) {
          if (!seen.has(id)) {
            seen.add(id)
            nextWishlist.push(id)
          }
          continue
        }
        const match = returnedByKey.get(id)
        if (!match) {
          wishlistChanged = true
          continue
        }
        if (match.id !== id || seen.has(match.id)) {
          wishlistChanged = true
        }
        if (!seen.has(match.id)) {
          seen.add(match.id)
          nextWishlist.push(match.id)
        }
      }

      const finalWishlist = nextWishlist.length > 0 ? nextWishlist : EMPTY_WISHLIST
      if (wishlistChanged) {
        persist(WISHLIST_KEY, finalWishlist)
      }

      updateSnapshot(
        buildSnapshot({
          wishlist: wishlistChanged ? finalWishlist : latestWishlist,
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

function hydrate() {
  if (typeof window === 'undefined') return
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
    // ignore storage errors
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
    writeStorage(CART_KEY, toStoredCartEntries(cartEntries))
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
    cartNeedsFetch = !isTabHidden && cartEntries.some((entry) => !hasFreshCachedProduct(entry.id))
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
      wishlist.some((id) => !hasFreshCachedProduct(id))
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
  cacheProducts,
  getProductCache: () => productCache,
  resolveCart: (entries) => resolveCartItems(entries, productCache, currentSnapshot.cart),
  resolveWishlist: resolveWishlistProducts,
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
