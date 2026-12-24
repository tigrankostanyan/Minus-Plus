import type {
  CartItem,
  OrderItemSummary,
  OrderLocation,
  OrderPaymentMethod,
  OrderRecord,
  OrderStatus,
  Product,
  StoredCartItem,
  ToastItem,
} from '~/types/shop'
import type { CartTotals } from '~/utils/cartHelpers'

export type SyncStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface PlaceOrderInput {
  orderId: string
  customerName: string
  phone: string
  address: string
  deliveryDistrict?: string
  location?: OrderLocation
  payment: OrderPaymentMethod
  notes?: string | null
  subtotal?: number
  deliveryFee?: number
  deliveryDistanceKm?: number | null
  deliveryFeePerKm?: number | null
  deliveryDistanceSource?: 'road' | 'estimate' | 'direct' | null
  total?: number
  status?: OrderStatus
  deliveryTimeframe?: string | null
  orderedItems?: Array<{
    productId: string
    selectedPack: string
    quantity: number
    variantId?: string
  }>
  itemSummaries?: OrderItemSummary[]
}

export interface DeliveryRules {
  freeDeliveryThreshold: number
  deliveryFee: number
}

export interface ShopSnapshot {
  hydrated: boolean
  cartEntries: StoredCartItem[]
  cartIdsKey: string
  cart: CartItem[]
  cartQuantityByProductId: ReadonlyMap<string, number>
  cartQuantityByPackKey: ReadonlyMap<string, number>
  cartEffectiveQuantityByKey: ReadonlyMap<string, number>
  cartSyncStatus: SyncStatus
  totals: CartTotals
  deliveryRules: DeliveryRules
  wishlist: string[]
  wishlistSet: ReadonlySet<string>
  wishlistIdsKey: string
  wishlistProducts: Product[]
  wishlistSyncStatus: SyncStatus
  stockOverrides: Record<string, number>
  deliveryDistrict: string
}

export interface ShopActions {
  addToCart: (product: Product, quantity?: number, selectedPack?: string, variantId?: string) => void
  addMultipleToCart: (products: Product[]) => void
  removeFromCart: (productId: string, selectedPack?: string, variantId?: string) => void
  updateQuantity: (productId: string, quantity: number, selectedPack?: string, variantId?: string) => void
  clearCart: () => void
  setProductStock: (productId: string, newStock: number) => void
  deductCartStock: () => void
  toggleWishlist: (product: Product, variantId?: string) => void
  clearWishlist: () => void
  placeOrder: (input: PlaceOrderInput) => OrderRecord | null
  setDeliveryDistrict: (district: string) => void
  showToast: (message: string, title?: string) => void
}

export interface ToastBridge {
  pushToast: (payload: Omit<ToastItem, 'id'>) => void
  showToast: (message: string, title?: string) => void
}

export const EMPTY_CART_ENTRIES: StoredCartItem[] = []
export const EMPTY_CART: CartItem[] = []
export const EMPTY_WISHLIST: string[] = []
export const EMPTY_PRODUCTS: Product[] = []
export const EMPTY_STOCK_OVERRIDES: Record<string, number> = {}
export const EMPTY_QUANTITY_MAP: ReadonlyMap<string, number> = new Map()
export const EMPTY_WISHLIST_SET: ReadonlySet<string> = new Set()
export const ZERO_TOTALS: CartTotals = {
  cartCount: 0,
  cartSubtotal: 0,
  deliveryFee: 0,
  cartTotal: 0,
}

export const DEFAULT_DELIVERY_RULES: DeliveryRules = {
  freeDeliveryThreshold: 0,
  deliveryFee: 0,
}

// Referentially stable snapshot for SSR useSyncExternalStore hydration
export const INITIAL_SNAPSHOT: ShopSnapshot = {
  hydrated: false,
  cartEntries: EMPTY_CART_ENTRIES,
  cartIdsKey: '',
  cart: EMPTY_CART,
  cartQuantityByProductId: EMPTY_QUANTITY_MAP,
  cartQuantityByPackKey: EMPTY_QUANTITY_MAP,
  cartEffectiveQuantityByKey: EMPTY_QUANTITY_MAP,
  cartSyncStatus: 'idle',
  totals: ZERO_TOTALS,
  deliveryRules: DEFAULT_DELIVERY_RULES,
  wishlist: EMPTY_WISHLIST,
  wishlistSet: EMPTY_WISHLIST_SET,
  wishlistIdsKey: '',
  wishlistProducts: EMPTY_PRODUCTS,
  wishlistSyncStatus: 'idle',
  stockOverrides: EMPTY_STOCK_OVERRIDES,
  deliveryDistrict: '',
}
