import { clearClientPageCache } from '~/services/productService'
import type { CartItem, OrderRecord, Product, StoredCartItem } from '~/types/shop'
import {
  addMultipleProductsToStoredCart,
  addProductToStoredCart,
  buildStoredCartPackQuantityMap,
  buildStoredCartQuantityMap,
  computeCartTotals,
  computeEffectiveCartLineQuantities,
  deductStockFromCart,
  removeProductFromStoredCart,
  toStoredCartEntries,
  updateStoredCartQuantity,
} from '~/utils/cartHelpers'
import {
  CART_KEY,
  LOCATION_KEY,
  WISHLIST_KEY,
} from '~/utils/stockStorage'
import { playRemoveSound } from '~/utils/sound'
import {
  EMPTY_CART,
  EMPTY_CART_ENTRIES,
  EMPTY_PRODUCTS,
  EMPTY_QUANTITY_MAP,
  EMPTY_WISHLIST,
  EMPTY_WISHLIST_SET,
  ZERO_TOTALS,
  type DeliveryRules,
  type ShopActions,
  type ShopSnapshot,
  type ToastBridge,
} from './shopTypes'

interface ShopActionsDeps {
  getSnapshot: () => ShopSnapshot
  updateSnapshot: (next: ShopSnapshot) => void
  persist: (key: string, value: unknown) => void
  getToastBridge: () => ToastBridge | null
  getDeliveryRules: () => DeliveryRules
  cacheProducts: (products: Product[]) => void
  getProductCache: () => ReadonlyMap<string, Product>
  resolveCart: (entries: StoredCartItem[]) => CartItem[]
  resolveWishlist: (ids: string[]) => Product[]
}

const isDeviceOffline = () => typeof navigator !== 'undefined' && !navigator.onLine

export function createShopActions({
  getSnapshot,
  updateSnapshot,
  persist,
  getToastBridge,
  getDeliveryRules,
  cacheProducts,
  getProductCache,
  resolveCart,
  resolveWishlist,
}: ShopActionsDeps): ShopActions {
  const computeTotals = (
    cart: CartItem[],
    stockOverrides: Record<string, number>,
    pendingEntries?: StoredCartItem[],
  ) => {
    const { freeDeliveryThreshold, deliveryFee } = getDeliveryRules()
    return computeCartTotals(
      cart,
      stockOverrides,
      freeDeliveryThreshold,
      deliveryFee,
      pendingEntries,
    )
  }

  const commitCartEntries = (nextEntries: StoredCartItem[]) => {
    const current = getSnapshot()
    const cleanEntries =
      nextEntries.length > 0 ? toStoredCartEntries(nextEntries) : EMPTY_CART_ENTRIES
    const nextCart = cleanEntries.length > 0 ? resolveCart(cleanEntries) : EMPTY_CART
    const nextQuantityMap =
      cleanEntries.length > 0 ? buildStoredCartQuantityMap(cleanEntries) : EMPTY_QUANTITY_MAP
    const nextPackQuantityMap =
      cleanEntries.length > 0
        ? buildStoredCartPackQuantityMap(cleanEntries, getProductCache())
        : EMPTY_QUANTITY_MAP
    const nextEffectiveQuantityMap =
      nextCart.length > 0
        ? computeEffectiveCartLineQuantities(nextCart, current.stockOverrides)
        : EMPTY_QUANTITY_MAP
    const nextSyncStatus =
      cleanEntries.length === 0
        ? 'ready'
        : nextCart.length === cleanEntries.length
          ? 'ready'
          : current.cartSyncStatus
    const nextTotals = computeTotals(
      nextCart,
      current.stockOverrides,
      nextSyncStatus === 'loading' ? cleanEntries : undefined,
    )

    updateSnapshot({
      ...current,
      cartEntries: cleanEntries,
      cartIdsKey: cleanEntries.map((entry) => entry.id).join(','),
      cart: nextCart,
      cartQuantityByProductId: nextQuantityMap,
      cartQuantityByPackKey: nextPackQuantityMap,
      cartEffectiveQuantityByKey: nextEffectiveQuantityMap,
      cartSyncStatus: nextSyncStatus,
      totals: nextTotals,
    })
    persist(CART_KEY, cleanEntries)
  }

  const commitStock = (nextOverrides: Record<string, number>) => {
    const current = getSnapshot()
    updateSnapshot({
      ...current,
      stockOverrides: nextOverrides,
      cartEffectiveQuantityByKey:
        current.cart.length > 0
          ? computeEffectiveCartLineQuantities(current.cart, nextOverrides)
          : EMPTY_QUANTITY_MAP,
      totals: computeTotals(
        current.cart,
        nextOverrides,
        current.cartSyncStatus === 'loading' ? current.cartEntries : undefined,
      ),
    })
  }

  const actions: ShopActions = {
    addToCart(product, quantity = 1, selectedPack) {
      if (isDeviceOffline()) return
      cacheProducts([product])
      const current = getSnapshot()
      const toast = getToastBridge()
      const result = addProductToStoredCart(
        current.cartEntries,
        product,
        quantity,
        current.stockOverrides,
        selectedPack,
      )

      if (result.status === 'out-of-stock') {
        toast?.pushToast({
          title: 'Սպառված է',
          subtitle: 'Ապրանքն այլևս առկա չէ պահեստում',
          image: product.image,
          type: 'info',
        })
        return
      }

      if (result.status === 'cart-full') {
        toast?.pushToast({
          title: 'Զամբյուղը լիքն է',
          subtitle: 'Մեկ պատվերում առավելագույնը 100 տեսակ ապրանք կարելի է ավելացնել',
          image: product.image,
          type: 'info',
        })
        return
      }

      if (result.status === 'at-cap') {
        toast?.pushToast({
          title: 'Պահեստի սահմանաչափ',
          subtitle: `Պահեստում առկա է առավելագույնը ${result.liveStock} հատ`,
          image: product.image,
          type: 'info',
        })
        return
      }

      commitCartEntries(result.nextEntries)
      toast?.pushToast({
        title: result.status === 'clamped' ? 'Պահեստի սահմանաչափ' : 'Ավելացվեց զամբյուղ',
        subtitle: `${product.name} (${result.pack})`,
        image: product.image,
        type: result.status === 'clamped' ? 'info' : 'cart',
      })
    },

    addMultipleToCart(productsToAdd) {
      if (isDeviceOffline()) return
      cacheProducts(productsToAdd)
      const current = getSnapshot()
      const toast = getToastBridge()
      const { nextEntries, addedCount } = addMultipleProductsToStoredCart(
        current.cartEntries,
        productsToAdd,
        current.stockOverrides,
      )

      if (addedCount > 0) {
        commitCartEntries(nextEntries)
        toast?.pushToast({
          title: 'Ավելացվեց զամբյուղ',
          subtitle: `Ավելացվեց ${addedCount} ապրանք զամբյուղում`,
          type: 'cart',
        })
      } else {
        toast?.pushToast({
          title: 'Ավելացումը չկատարվեց',
          subtitle: 'Առկա ապրանքները արդեն զամբյուղում են կամ սպառված են',
          type: 'info',
        })
      }
    },

    removeFromCart(productId, selectedPack) {
      if (isDeviceOffline()) return
      const current = getSnapshot()
      const nextEntries = removeProductFromStoredCart(
        current.cartEntries,
        productId,
        selectedPack,
        getProductCache(),
      )
      if (nextEntries.length !== current.cartEntries.length) {
        playRemoveSound()
        commitCartEntries(nextEntries)
      }
    },

    updateQuantity(productId, quantity, selectedPack) {
      if (isDeviceOffline()) return
      const current = getSnapshot()
      const nextEntries = updateStoredCartQuantity(
        current.cartEntries,
        productId,
        quantity,
        current.stockOverrides,
        getProductCache(),
        selectedPack,
      )
      if (nextEntries !== current.cartEntries) {
        if (nextEntries.length < current.cartEntries.length) {
          playRemoveSound()
        }
        commitCartEntries(nextEntries)
      }
    },

    clearCart() {
      if (isDeviceOffline()) return
      const current = getSnapshot()
      if (current.cartEntries.length > 0) {
        playRemoveSound()
      }
      updateSnapshot({
        ...current,
        cartEntries: EMPTY_CART_ENTRIES,
        cartIdsKey: '',
        cart: EMPTY_CART,
        cartQuantityByProductId: EMPTY_QUANTITY_MAP,
        cartQuantityByPackKey: EMPTY_QUANTITY_MAP,
        cartEffectiveQuantityByKey: EMPTY_QUANTITY_MAP,
        cartSyncStatus: 'ready',
        totals: ZERO_TOTALS,
      })
      persist(CART_KEY, EMPTY_CART_ENTRIES)
    },

    setProductStock(productId, newStock) {
      const current = getSnapshot()
      commitStock({ ...current.stockOverrides, [productId]: Math.max(0, newStock) })
    },

    deductCartStock() {
      const current = getSnapshot()
      commitStock(deductStockFromCart(current.cart, current.stockOverrides))
    },

    toggleWishlist(product) {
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
        ...(input.location ? { location: input.location } : {}),
        payment: input.payment,
        ...(input.notes ? { notes: input.notes } : {}),
        total: input.total ?? current.totals.cartTotal,
        itemCount: orderedItemCount,
        status: input.status ?? 'PENDING_APPROVAL',
        deliveryTimeframe: input.deliveryTimeframe ?? null,
      }

      let nextOverrides: Record<string, number>
      let remainingEntries: StoredCartItem[] = EMPTY_CART_ENTRIES

      if (orderedItems && orderedItems.length > 0) {
        const orderedCartForDeduct: CartItem[] = []
        const qtyToSubtractByKey = new Map<string, number>()
        const cache = getProductCache()

        for (const ordered of orderedItems) {
          const key = `${ordered.productId}::${ordered.selectedPack}`
          qtyToSubtractByKey.set(key, (qtyToSubtractByKey.get(key) ?? 0) + ordered.quantity)
          const cachedProd = cache.get(ordered.productId)
          if (cachedProd) {
            orderedCartForDeduct.push({
              product: cachedProd,
              quantity: ordered.quantity,
              selectedPack: ordered.selectedPack,
            })
          }
        }

        nextOverrides = deductStockFromCart(orderedCartForDeduct, current.stockOverrides)

        const kept: StoredCartItem[] = []
        for (const entry of current.cartEntries) {
          const cachedProd = cache.get(entry.id)
          const resolvedPack =
            entry.selectedPack?.trim() ||
            (cachedProd?.packOptions?.[0] ?? cachedProd?.unit ?? '')
          const key = `${entry.id}::${resolvedPack}`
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
          totals: computeTotals(nextCart, nextOverrides),
        })
      }
      persist(CART_KEY, remainingEntries)

      getToastBridge()?.showToast(`Պատվեր #${order.id}-ը գրանցվեց`)
      return order
    },

    setDeliveryDistrict(district) {
      const current = getSnapshot()
      updateSnapshot({ ...current, deliveryDistrict: district })
      persist(LOCATION_KEY, district)
      getToastBridge()?.showToast(`Առաքման տարածքը փոխվեց՝ ${district}`)
    },

    showToast(message, title) {
      getToastBridge()?.showToast(message, title)
    },
  }

  return actions
}
