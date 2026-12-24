import { clearClientPageCache } from '~/services/productService'
import type { CartItem, OrderRecord, StoredCartItem } from '~/types/shop'
import {
  buildStoredCartPackQuantityMap,
  buildStoredCartQuantityMap,
  computeCartTotals,
  computeEffectiveCartLineQuantities,
  deductStockFromCart,
  getCartLineKey,
  getDefaultPack,
  getVariantProduct,
  resolveProductVariant,
  toStoredCartEntries,
} from '~/utils/cartHelpers'
import { CART_KEY, LOCATION_KEY, WISHLIST_KEY } from '~/utils/stockStorage'
import { playRemoveSound } from '~/utils/sound'
import { isDeviceOffline, type ShopActionsDeps } from './shopCartActions'
import { toPersistedCartEntries } from './shopPersistence'
import {
  EMPTY_CART,
  EMPTY_CART_ENTRIES,
  EMPTY_PRODUCTS,
  EMPTY_QUANTITY_MAP,
  EMPTY_WISHLIST,
  EMPTY_WISHLIST_SET,
  ZERO_TOTALS,
  type ShopActions,
} from './shopTypes'

import { setWishlistVariantId } from './wishlistVariants'

type CatalogActionKeys =
  | 'toggleWishlist'
  | 'clearWishlist'
  | 'placeOrder'
  | 'setDeliveryDistrict'
  | 'showToast'

export function createCatalogActions({
  getSnapshot,
  updateSnapshot,
  persist,
  getToastBridge,
  getDeliveryRules,
  cacheProducts,
  getProductCache,
  resolveCart,
  resolveWishlist,
}: ShopActionsDeps): Pick<ShopActions, CatalogActionKeys> {
  return {
    toggleWishlist(product, variantId) {
      if (isDeviceOffline()) return
      cacheProducts([product])
      const current = getSnapshot()
      const exists = current.wishlistSet.has(product.id)
      const nextWishlist = exists
        ? current.wishlist.filter((id) => id !== product.id)
        : [...current.wishlist, product.id]

      const finalWishlist = nextWishlist.length > 0 ? nextWishlist : EMPTY_WISHLIST
      updateSnapshot({
        ...current,
        wishlist: finalWishlist,
        wishlistSet: finalWishlist.length > 0 ? new Set(finalWishlist) : EMPTY_WISHLIST_SET,
        wishlistIdsKey: finalWishlist.join(','),
        wishlistProducts: resolveWishlist(finalWishlist),
      })
      persist(WISHLIST_KEY, finalWishlist)
      setWishlistVariantId(product.id, exists ? undefined : variantId)

      getToastBridge()?.pushToast({
        title: exists ? 'Հեռացվեց նախընտրածներից' : 'Նախընտրածներում է',
        subtitle: product.name,
        image: product.image,
        type: 'wish',
        sound: exists ? 'remove' : 'wish',
      })
    },

    clearWishlist() {
      if (isDeviceOffline()) return
      const current = getSnapshot()
      if (current.wishlist.length === 0) return
      playRemoveSound()
      updateSnapshot({
        ...current,
        wishlist: EMPTY_WISHLIST,
        wishlistSet: EMPTY_WISHLIST_SET,
        wishlistIdsKey: '',
        wishlistProducts: EMPTY_PRODUCTS,
        wishlistSyncStatus: 'ready',
      })
      persist(WISHLIST_KEY, EMPTY_WISHLIST)
    },

    placeOrder(input) {
      const current = getSnapshot()
      const orderedItems = input.orderedItems
      const orderedItemCount = orderedItems
        ? orderedItems.reduce((sum, item) => sum + item.quantity, 0)
        : current.totals.cartCount

      const order: OrderRecord = {
        id: input.orderId.trim(),
        createdAt: new Date().toISOString(),
        customerName: input.customerName.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        ...(input.deliveryDistrict ? { deliveryDistrict: input.deliveryDistrict.trim() } : {}),
        ...(input.location ? { location: input.location } : {}),
        payment: input.payment,
        ...(input.notes ? { notes: input.notes } : {}),
        ...(typeof input.subtotal === 'number' ? { subtotal: input.subtotal } : {}),
        ...(typeof input.deliveryFee === 'number' ? { deliveryFee: input.deliveryFee } : {}),
        ...(input.deliveryDistanceKm !== undefined
          ? { deliveryDistanceKm: input.deliveryDistanceKm }
          : {}),
        ...(input.deliveryFeePerKm !== undefined
          ? { deliveryFeePerKm: input.deliveryFeePerKm }
          : {}),
        ...(input.deliveryDistanceSource !== undefined
          ? { deliveryDistanceSource: input.deliveryDistanceSource }
          : {}),
        total: input.total ?? current.totals.cartTotal,
        itemCount: orderedItemCount,
        status: input.status ?? 'PENDING_APPROVAL',
        deliveryTimeframe: input.deliveryTimeframe ?? null,
        ...(input.itemSummaries?.length ? { items: input.itemSummaries } : {}),
      }

      let nextOverrides: Record<string, number>
      let remainingEntries: StoredCartItem[] = EMPTY_CART_ENTRIES

      if (orderedItems && orderedItems.length > 0) {
        const orderedCartForDeduct: CartItem[] = []
        const qtyToSubtractByKey = new Map<string, number>()
        const cache = getProductCache()

        for (const ordered of orderedItems) {
          const cachedProd = cache.get(ordered.productId)
          const matchedVariant = cachedProd
            ? resolveProductVariant(cachedProd, ordered.variantId)
            : undefined
          const effVariantId = matchedVariant?.id ?? ordered.variantId
          const key = getCartLineKey(ordered.productId, ordered.selectedPack, effVariantId)
          qtyToSubtractByKey.set(key, (qtyToSubtractByKey.get(key) ?? 0) + ordered.quantity)
          if (cachedProd) {
            const sellable = getVariantProduct(cachedProd, matchedVariant)
            orderedCartForDeduct.push({
              product: sellable,
              quantity: ordered.quantity,
              selectedPack: ordered.selectedPack,
              ...(effVariantId ? { variantId: effVariantId } : {}),
              ...(matchedVariant ? { variant: matchedVariant } : {}),
            })
          }
        }

        nextOverrides = deductStockFromCart(orderedCartForDeduct, current.stockOverrides)

        const kept: StoredCartItem[] = []
        for (const entry of current.cartEntries) {
          const cachedProd = cache.get(entry.id)
          const matchedVariant = cachedProd
            ? resolveProductVariant(cachedProd, entry.variantId)
            : undefined
          const resolvedPack =
            entry.selectedPack?.trim() ||
            (cachedProd ? getDefaultPack(getVariantProduct(cachedProd, matchedVariant)) : '')
          const effVariantId = matchedVariant?.id ?? entry.variantId
          const key = getCartLineKey(entry.id, resolvedPack, effVariantId)
          const subtract = qtyToSubtractByKey.get(key) ?? 0
          if (subtract > 0) {
            const left = entry.quantity - subtract
            qtyToSubtractByKey.set(key, Math.max(0, subtract - entry.quantity))
            if (left > 0) {
              kept.push({ ...entry, quantity: left })
            }
          } else {
            kept.push(entry)
          }
        }
        remainingEntries = kept.length > 0 ? toStoredCartEntries(kept) : EMPTY_CART_ENTRIES
      } else {
        nextOverrides = deductStockFromCart(current.cart, current.stockOverrides)
      }

      clearClientPageCache()

      if (remainingEntries.length === 0) {
        updateSnapshot({
          ...current,
          stockOverrides: nextOverrides,
          cartEntries: EMPTY_CART_ENTRIES,
          cartIdsKey: '',
          cart: EMPTY_CART,
          cartQuantityByProductId: EMPTY_QUANTITY_MAP,
          cartQuantityByPackKey: EMPTY_QUANTITY_MAP,
          cartEffectiveQuantityByKey: EMPTY_QUANTITY_MAP,
          cartSyncStatus: 'ready',
          totals: ZERO_TOTALS,
        })
      } else {
        const nextCart = resolveCart(remainingEntries)
        const nextQuantityMap = buildStoredCartQuantityMap(remainingEntries)
        const nextPackQuantityMap = buildStoredCartPackQuantityMap(
          remainingEntries,
          getProductCache(),
        )
        const nextEffectiveQuantityMap = computeEffectiveCartLineQuantities(
          nextCart,
          nextOverrides,
        )
        const { freeDeliveryThreshold, deliveryFee } = getDeliveryRules()
        updateSnapshot({
          ...current,
          stockOverrides: nextOverrides,
          cartEntries: remainingEntries,
          cartIdsKey: remainingEntries.map((e) => e.id).join(','),
          cart: nextCart,
          cartQuantityByProductId: nextQuantityMap,
          cartQuantityByPackKey: nextPackQuantityMap,
          cartEffectiveQuantityByKey: nextEffectiveQuantityMap,
          cartSyncStatus: 'ready',
          totals: computeCartTotals(nextCart, nextOverrides, freeDeliveryThreshold, deliveryFee),
        })
      }
      persist(CART_KEY, toPersistedCartEntries(remainingEntries, getProductCache()))

      getToastBridge()?.showToast(`Պատվեր #${order.id}-ը գրանցվեց`)
      return order
    },

    setDeliveryDistrict(district) {
      const current = getSnapshot()
      updateSnapshot({ ...current, deliveryDistrict: district })
      persist(LOCATION_KEY, district)
    },

    showToast(message, title) {
      getToastBridge()?.showToast(message, title)
    },
  }
}
