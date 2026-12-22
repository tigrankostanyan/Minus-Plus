import type { CartItem, Product, StoredCartItem } from '~/types/shop'
import {
  buildStoredCartPackQuantityMap,
  buildStoredCartQuantityMap,
  computeCartTotals,
  computeEffectiveCartLineQuantities,
  resolveCartItems,
} from '~/utils/cartHelpers'
import { areCartItemsEqual, areProductArraysEqual } from './shopPersistence'
import {
  EMPTY_CART,
  EMPTY_QUANTITY_MAP,
  EMPTY_WISHLIST_SET,
  ZERO_TOTALS,
  type DeliveryRules,
  type ShopSnapshot,
  type SyncStatus,
} from './shopTypes'

export type SnapshotOverrides = Partial<ShopSnapshot> & {
  cartEntries?: StoredCartItem[]
  wishlist?: string[]
  stockOverrides?: Record<string, number>
  cartSyncStatus?: SyncStatus
  wishlistSyncStatus?: SyncStatus
}

function computeTotals(
  cart: CartItem[],
  stockOverrides: Record<string, number>,
  deliveryRules: DeliveryRules,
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

export function buildShopSnapshot(
  prev: ShopSnapshot,
  productCache: ReadonlyMap<string, Product>,
  deliveryRules: DeliveryRules,
  resolveWishlistProducts: (ids: string[]) => Product[],
  overrides: SnapshotOverrides = {},
): ShopSnapshot {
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
        deliveryRules,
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
