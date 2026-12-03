export const CART_KEY = 'pm_cart_v1'
export const WISHLIST_KEY = 'pm_wishlist_v1'
export const STOCK_KEY = 'pm_stock_overrides_v1'
export const LOCATION_KEY = 'pm_delivery_district_v1'

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    return
  }
}

export function getEffectiveStock(
  productId: string,
  defaultStock: number,
  overrides: Record<string, number>,
): number {
  const value = overrides[productId]
  return typeof value === 'number' ? Math.max(0, value) : defaultStock
}
