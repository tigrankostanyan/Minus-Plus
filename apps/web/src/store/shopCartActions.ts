import type { CartItem, Product, StoredCartItem } from '~/types/shop'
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
import { CART_KEY } from '~/utils/stockStorage'
import { playRemoveSound } from '~/utils/sound'
import { toPersistedCartEntries } from './shopPersistence'
import {
  EMPTY_CART,
  EMPTY_CART_ENTRIES,
  EMPTY_QUANTITY_MAP,
  ZERO_TOTALS,
  type DeliveryRules,
  type ShopActions,
  type ShopSnapshot,
  type ToastBridge,
} from './shopTypes'

export interface ShopActionsDeps {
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

export const isDeviceOffline = () => typeof navigator !== 'undefined' && !navigator.onLine

type CartActionKeys =
  | 'addToCart'
  | 'addMultipleToCart'
  | 'removeFromCart'
  | 'updateQuantity'
  | 'clearCart'
  | 'setProductStock'
  | 'deductCartStock'

export function createCartActions({
  getSnapshot,
  updateSnapshot,
  persist,
  getToastBridge,
  getDeliveryRules,
  cacheProducts,
  getProductCache,
  resolveCart,
}: ShopActionsDeps): Pick<ShopActions, CartActionKeys> {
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
    persist(CART_KEY, toPersistedCartEntries(cleanEntries, getProductCache()))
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

  return {
    addToCart(product, quantity = 1, selectedPack, variantId) {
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
        variantId,
      )
      const toastImage = result.variant?.image || product.image
      const variantSuffix = result.variant ? ` · ${result.variant.label}` : ''

      if (result.status === 'invalid-price') {
        toast?.pushToast({
          title: 'Գինը սահմանված չէ',
          subtitle: 'Այս ապրանքը ներկայումս հնարավոր չէ ավելացնել զամբյուղ',
          image: toastImage,
          type: 'info',
        })
        return
      }

      if (result.status === 'out-of-stock') {
        toast?.pushToast({
          title: 'Սպառված է',
          subtitle: result.variant
            ? `«${result.variant.label}» տարբերակն այլևս առկա չէ պահեստում`
            : 'Ապրանքն այլևս առկա չէ պահեստում',
          image: toastImage,
          type: 'info',
        })
        return
      }

      if (result.status === 'cart-full') {
        toast?.pushToast({
          title: 'Զամբյուղը լիքն է',
          subtitle: 'Մեկ պատվերում առավելագույնը 100 տեսակ ապրանք կարելի է ավելացնել',
          image: toastImage,
          type: 'info',
        })
        return
      }

      if (result.status === 'at-cap') {
        toast?.pushToast({
          title: 'Պահեստի սահմանաչափ',
          subtitle: `Պահեստում առկա է առավելագույնը ${result.liveStock} հատ`,
          image: toastImage,
          type: 'info',
        })
        return
      }

      commitCartEntries(result.nextEntries)
      toast?.pushToast({
        title: result.status === 'clamped' ? 'Պահեստի սահմանաչափ' : 'Ավելացվեց զամբյուղ',
        subtitle: `${product.name}${variantSuffix} (${result.pack})`,
        image: toastImage,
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

    removeFromCart(productId, selectedPack, variantId) {
      if (isDeviceOffline()) return
      const current = getSnapshot()
      const nextEntries = removeProductFromStoredCart(
        current.cartEntries,
        productId,
        selectedPack,
        getProductCache(),
        variantId,
      )
      if (nextEntries.length !== current.cartEntries.length) {
        playRemoveSound()
        commitCartEntries(nextEntries)
      }
    },

    updateQuantity(productId, quantity, selectedPack, variantId) {
      if (isDeviceOffline()) return
      const current = getSnapshot()
      const nextEntries = updateStoredCartQuantity(
        current.cartEntries,
        productId,
        quantity,
        current.stockOverrides,
        getProductCache(),
        selectedPack,
        variantId,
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
  }
}
