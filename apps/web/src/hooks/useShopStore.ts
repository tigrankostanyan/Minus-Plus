import { useSyncExternalStore } from 'react'
import type { DeliveryRules } from '~/store/shopTypes'
import {
  type ShopActions,
  type ShopSnapshot,
  type SyncStatus,
  shopStore,
} from '~/store/shopStore'
import type { CartItem, Product } from '~/types/shop'
import type { CartTotals } from '~/utils/cartHelpers'
import { getEffectiveStock } from '~/utils/stockStorage'
import {
  getCartLineKey,
  getEffectiveVariantStock,
  getMaxAddablePackQuantity,
  getStoredCartStockUnits,
} from '~/utils/cartHelpers'

// Selectors must return primitives or cached fields on ShopSnapshot so snapshots stay referentially stable
export function useShopSelector<T>(selector: (snapshot: ShopSnapshot) => T): T {
  return useSyncExternalStore(
    shopStore.subscribe,
    () => selector(shopStore.getSnapshot()),
    () => selector(shopStore.getServerSnapshot()),
  )
}

export function useShopHydrated(): boolean {
  return useShopSelector((s) => s.hydrated)
}

export function useProductCartQuantity(productId: string): number {
  return useShopSelector((s) => s.cartQuantityByProductId.get(productId) ?? 0)
}

/** Stock units (base packs) consumed by this product (or variant) across ALL pack sizes in the cart. */
export function useProductCartStockUnits(product: Product, variantId?: string): number {
  return useShopSelector((s) => getStoredCartStockUnits(s.cartEntries, product, variantId))
}

/** Maximum additional quantity of `selectedPack` that can be added to the cart. */
export function useMaxAddablePackQuantity(
  product: Product,
  selectedPack?: string,
  variantId?: string,
): number {
  return useShopSelector((s) =>
    getMaxAddablePackQuantity(
      s.cartEntries,
      product,
      getEffectiveVariantStock(product, s.stockOverrides, variantId),
      selectedPack,
      variantId,
    ),
  )
}

export function useCartPackQuantity(
  productId: string,
  selectedPack?: string,
  variantId?: string,
): number {
  return useShopSelector((s) => {
    if (!selectedPack) return s.cartQuantityByProductId.get(productId) ?? 0
    return s.cartQuantityByPackKey.get(getCartLineKey(productId, selectedPack, variantId)) ?? 0
  })
}

export function useCartLineEffectiveQuantity(
  productId: string,
  selectedPack: string,
  fallback: number,
  variantId?: string,
): number {
  return useShopSelector(
    (s) =>
      s.cartEffectiveQuantityByKey.get(getCartLineKey(productId, selectedPack, variantId)) ??
      fallback,
  )
}

export function useDeliveryRules(): DeliveryRules {
  return useShopSelector((s) => s.deliveryRules)
}

export function useIsWishlisted(productId: string): boolean {
  return useShopSelector((s) => s.wishlistSet.has(productId))
}

export function useProductStock(productId: string, defaultStock: number): number {
  return useShopSelector((s) => getEffectiveStock(productId, defaultStock, s.stockOverrides))
}

export function useVariantStock(product: Product, variantId?: string): number {
  return useShopSelector((s) => getEffectiveVariantStock(product, s.stockOverrides, variantId))
}

export function useCartEntriesCount(): number {
  return useShopSelector((s) => s.cartEntries.length)
}

export function useCartIdsKey(): string {
  return useShopSelector((s) => s.cartIdsKey)
}

export function useCartSyncStatus(): SyncStatus {
  return useShopSelector((s) => s.cartSyncStatus)
}

export function useCartItems(): CartItem[] {
  return useShopSelector((s) => s.cart)
}

export function useCartTotals(): CartTotals {
  return useShopSelector((s) => s.totals)
}

export function useCartCount(): number {
  return useShopSelector((s) => s.totals.cartCount)
}

export function useCartSubtotal(): number {
  return useShopSelector((s) => s.totals.cartSubtotal)
}

export function useWishlistSet(): ReadonlySet<string> {
  return useShopSelector((s) => s.wishlistSet)
}

export function useWishlistIdsKey(): string {
  return useShopSelector((s) => s.wishlistIdsKey)
}

export function useWishlistProducts(): Product[] {
  return useShopSelector((s) => s.wishlistProducts)
}

export function useWishlistSyncStatus(): SyncStatus {
  return useShopSelector((s) => s.wishlistSyncStatus)
}

export function useWishlistCount(): number {
  return useShopSelector((s) => s.wishlist.length)
}

export function useDeliveryDistrict(): string {
  return useShopSelector((s) => s.deliveryDistrict)
}

export function useShopActions(): ShopActions {
  return shopStore.actions
}
