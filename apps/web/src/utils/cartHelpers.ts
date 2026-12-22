import type { CartItem, Product, StoredCartItem } from '~/types/shop'
import { getDefaultPack, getMaxPackQuantity, getPackPrice, getPackStockUnits } from '~/utils/format'
import { getEffectiveStock } from '~/utils/stockStorage'

export { getDefaultPack }

export const MAX_CART_LINES = 100

export interface AddProductResult {
  nextEntries: StoredCartItem[]
  status: 'out-of-stock' | 'at-cap' | 'clamped' | 'added' | 'cart-full'
  liveStock: number
  addedQty: number
  pack: string
}

export interface CartTotals {
  cartCount: number
  cartSubtotal: number
  deliveryFee: number
  cartTotal: number
}

export function getCartItemUnitPrice(item: CartItem): number {
  return getPackPrice(
    item.product.price,
    item.product.unit,
    item.product.packOptions,
    item.selectedPack,
  )
}

function resolveEntryPack(product: Product, selectedPack?: string): string {
  const clean = typeof selectedPack === 'string' ? selectedPack.trim() : ''
  if (clean && product.packOptions.includes(clean)) {
    return clean
  }
  return getDefaultPack(product)
}

/** Stock units (base packs) consumed by `quantity` of `pack` of this product. */
export function getLineStockUnits(product: Product, pack: string, quantity: number): number {
  return getPackStockUnits(quantity, product.unit, product.packOptions, pack)
}

/** Total stock units consumed by every cart entry of this product, across all pack sizes. */
export function getStoredCartStockUnits(entries: StoredCartItem[], product: Product): number {
  let total = 0
  for (const entry of entries) {
    if (entry.id !== product.id) continue
    total += getLineStockUnits(product, resolveEntryPack(product, entry.selectedPack), entry.quantity)
  }
  return total
}

function matchesCartEntry(
  entry: StoredCartItem,
  productId: string,
  selectedPack?: string,
  defaultPack?: string,
): boolean {
  if (entry.id !== productId) return false
  if (selectedPack === undefined) return true
  const entryPack = entry.selectedPack || defaultPack || ''
  return entryPack === selectedPack
}

/**
 * Strips any extra properties so only `{ id, quantity, selectedPack? }` reaches localStorage.
 */
export function toStoredCartEntries(entries: StoredCartItem[]): StoredCartItem[] {
  return entries.map((entry) => ({
    id: entry.id,
    quantity: entry.quantity,
    ...(entry.selectedPack ? { selectedPack: entry.selectedPack } : {}),
  }))
}

export function buildStoredCartQuantityMap(entries: StoredCartItem[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const entry of entries) {
    map.set(entry.id, (map.get(entry.id) ?? 0) + entry.quantity)
  }
  return map
}

export function buildStoredCartPackQuantityMap(
  entries: StoredCartItem[],
  productCache: ReadonlyMap<string, Product>,
): Map<string, number> {
  const map = new Map<string, number>()
  for (const entry of entries) {
    const product = productCache.get(entry.id)
    const pack = product ? resolveEntryPack(product, entry.selectedPack) : (entry.selectedPack?.trim() ?? '')
    const key = `${entry.id}::${pack}`
    map.set(key, (map.get(key) ?? 0) + entry.quantity)
  }
  return map
}

export function computeEffectiveCartLineQuantities(
  cart: CartItem[],
  stockOverrides: Record<string, number>,
): Map<string, number> {
  const effectiveByKey = new Map<string, number>()
  const remainingStockById = new Map<string, number>()

  for (const item of cart) {
    const pid = item.product.id
    const remaining = remainingStockById.has(pid)
      ? (remainingStockById.get(pid) ?? 0)
      : getEffectiveStock(pid, item.product.stock, stockOverrides)
    const effectiveQty =
      remaining <= 0
        ? 0
        : Math.min(
            item.quantity,
            getMaxPackQuantity(
              remaining,
              item.product.unit,
              item.product.packOptions,
              item.selectedPack,
            ),
          )
    const used = effectiveQty > 0 ? getLineStockUnits(item.product, item.selectedPack, effectiveQty) : 0
    remainingStockById.set(pid, Math.max(0, remaining - used))
    effectiveByKey.set(`${pid}::${item.selectedPack}`, effectiveQty)
  }

  return effectiveByKey
}

export function resolveCartItems(
  entries: StoredCartItem[],
  productCache: ReadonlyMap<string, Product>,
  prevCart?: CartItem[],
): CartItem[] {
  let prevByKey: Map<string, CartItem> | null = null
  if (prevCart && prevCart.length > 0) {
    prevByKey = new Map()
    for (const item of prevCart) {
      prevByKey.set(`${item.product.id}::${item.selectedPack}`, item)
    }
  }

  const items: CartItem[] = []
  for (const entry of entries) {
    const product = productCache.get(entry.id)
    if (!product) continue
    const selectedPack = resolveEntryPack(product, entry.selectedPack)
    const prev = prevByKey?.get(`${product.id}::${selectedPack}`)
    if (prev && prev.product === product && prev.quantity === entry.quantity) {
      items.push(prev)
    } else {
      items.push({
        product,
        quantity: entry.quantity,
        selectedPack,
      })
    }
  }
  return items
}

export function getStoredCartQuantity(entries: StoredCartItem[], productId: string): number {
  return entries.reduce((sum, entry) => (entry.id === productId ? sum + entry.quantity : sum), 0)
}

/** Maximum additional quantity of `selectedPack` that can be added given current cart entries and `liveStock`. */
export function getMaxAddablePackQuantity(
  entries: StoredCartItem[],
  product: Product,
  liveStock: number,
  selectedPack?: string,
): number {
  if (!Number.isFinite(liveStock) || liveStock <= 0) return 0
  const defaultPack = getDefaultPack(product)
  const pack = resolveEntryPack(product, selectedPack)
  const idx = entries.findIndex((entry) => matchesCartEntry(entry, product.id, pack, defaultPack))
  const existingQty = idx === -1 ? 0 : entries[idx].quantity
  const otherEntriesUnits =
    idx === -1
      ? getStoredCartStockUnits(entries, product)
      : getStoredCartStockUnits(
          entries.filter((_, i) => i !== idx),
          product,
        )
  const maxTotalForPack = getMaxPackQuantity(
    Math.max(0, liveStock - otherEntriesUnits),
    product.unit,
    product.packOptions,
    pack,
  )
  return Math.max(0, maxTotalForPack - existingQty)
}

export function addProductToStoredCart(
  entries: StoredCartItem[],
  product: Product,
  quantity: number,
  stockOverrides: Record<string, number>,
  selectedPack?: string,
): AddProductResult {
  const defaultPack = getDefaultPack(product)
  const pack = resolveEntryPack(product, selectedPack)
  const liveStock = getEffectiveStock(product.id, product.stock, stockOverrides)
  if (liveStock <= 0) {
    return { nextEntries: entries, status: 'out-of-stock', liveStock, addedQty: 0, pack }
  }

  const normalizedQty = Math.max(1, Math.floor(quantity))
  const available = getMaxAddablePackQuantity(entries, product, liveStock, pack)
  if (available <= 0) {
    return { nextEntries: entries, status: 'at-cap', liveStock, addedQty: 0, pack }
  }

  const idx = entries.findIndex((entry) => matchesCartEntry(entry, product.id, pack, defaultPack))
  const addQty = Math.min(normalizedQty, available)
  if (idx === -1 && entries.length >= MAX_CART_LINES) {
    return { nextEntries: entries, status: 'cart-full', liveStock, addedQty: 0, pack }
  }
  const nextEntries =
    idx === -1
      ? [...entries, { id: product.id, quantity: addQty, selectedPack: pack }]
      : entries.map((entry, i) =>
          i === idx
            ? { id: entry.id, quantity: entry.quantity + addQty, selectedPack: pack }
            : entry,
        )

  return {
    nextEntries,
    status: normalizedQty > available ? 'clamped' : 'added',
    liveStock,
    addedQty: addQty,
    pack,
  }
}

export function addMultipleProductsToStoredCart(
  entries: StoredCartItem[],
  products: Product[],
  stockOverrides: Record<string, number>,
): { nextEntries: StoredCartItem[]; addedCount: number } {
  let addedCount = 0
  const nextEntries = toStoredCartEntries(entries)
  const totalByProductId = new Map<string, number>()
  for (const product of products) {
    totalByProductId.set(product.id, getStoredCartStockUnits(nextEntries, product))
  }
  const indexByPackKey = new Map<string, number>()

  for (let i = 0; i < nextEntries.length; i++) {
    const e = nextEntries[i]
    indexByPackKey.set(`${e.id}::${e.selectedPack ?? ''}`, i)
  }

  for (const product of products) {
    const liveStock = getEffectiveStock(product.id, product.stock, stockOverrides)
    if (liveStock <= 0) continue

    const currentQty = totalByProductId.get(product.id) ?? 0
    if (currentQty >= liveStock) continue

    const defaultPack = getDefaultPack(product)
    let idx = indexByPackKey.get(`${product.id}::${defaultPack}`)
    if (idx === undefined) {
      idx = indexByPackKey.get(`${product.id}::`)
    }
    if (idx === undefined) {
      if (nextEntries.length >= MAX_CART_LINES) continue
      const newIdx = nextEntries.length
      nextEntries.push({ id: product.id, quantity: 1, selectedPack: defaultPack })
      indexByPackKey.set(`${product.id}::${defaultPack}`, newIdx)
    } else {
      nextEntries[idx] = {
        ...nextEntries[idx],
        quantity: nextEntries[idx].quantity + 1,
        selectedPack: defaultPack,
      }
      indexByPackKey.set(`${product.id}::${defaultPack}`, idx)
    }
    totalByProductId.set(product.id, currentQty + 1)
    addedCount += 1
  }

  return addedCount > 0 ? { nextEntries, addedCount } : { nextEntries: entries, addedCount: 0 }
}

export function removeProductFromStoredCart(
  entries: StoredCartItem[],
  productId: string,
  selectedPack?: string,
  productCache?: ReadonlyMap<string, Product>,
): StoredCartItem[] {
  if (selectedPack === undefined) {
    return entries.filter((entry) => entry.id !== productId)
  }
  const cachedProduct = productCache?.get(productId)
  const defaultPack = cachedProduct ? getDefaultPack(cachedProduct) : undefined
  return entries.filter(
    (entry) => !matchesCartEntry(entry, productId, selectedPack, defaultPack),
  )
}

export function updateStoredCartQuantity(
  entries: StoredCartItem[],
  productId: string,
  quantity: number,
  stockOverrides: Record<string, number>,
  productCache: ReadonlyMap<string, Product>,
  selectedPack?: string,
): StoredCartItem[] {
  const normalizedQty = Math.floor(quantity)
  if (normalizedQty <= 0) {
    return removeProductFromStoredCart(entries, productId, selectedPack, productCache)
  }

  const cachedProduct = productCache.get(productId)
  const defaultPack = cachedProduct ? getDefaultPack(cachedProduct) : undefined
  const targetIdx = entries.findIndex((entry) =>
    matchesCartEntry(entry, productId, selectedPack, defaultPack),
  )
  if (targetIdx === -1) return entries
  const target = entries[targetIdx]

  const liveStock = cachedProduct
    ? getEffectiveStock(productId, cachedProduct.stock, stockOverrides)
    : normalizedQty
  const targetPack = cachedProduct ? resolveEntryPack(cachedProduct, target.selectedPack) : ''
  const otherUnits = cachedProduct
    ? Math.max(
        0,
        getStoredCartStockUnits(entries, cachedProduct) -
          getLineStockUnits(cachedProduct, targetPack, target.quantity),
      )
    : 0
  const isDecrement = normalizedQty < target.quantity
  // When stock dropped below combined multi-pack quantities, allow decrementing
  // this line cleanly against liveStock instead of accidentally deleting it.
  const maxForLine = cachedProduct
    ? getMaxPackQuantity(
        isDecrement ? Math.max(0, liveStock) : Math.max(0, liveStock - otherUnits),
        cachedProduct.unit,
        cachedProduct.packOptions,
        targetPack,
      )
    : normalizedQty
  const clamped = Math.min(normalizedQty, maxForLine)

  if (clamped <= 0) {
    return removeProductFromStoredCart(entries, productId, selectedPack, productCache)
  }
  if (clamped === target.quantity) return entries

  return entries.map((entry, idx) =>
    idx === targetIdx ? { ...entry, quantity: clamped } : entry,
  )
}

export function deductStockFromCart(
  cart: CartItem[],
  stockOverrides: Record<string, number>,
): Record<string, number> {
  const next = { ...stockOverrides }
  for (const item of cart) {
    const cur = getEffectiveStock(item.product.id, item.product.stock, next)
    if (cur > 0) {
      next[item.product.id] = Math.max(
        0,
        cur - getLineStockUnits(item.product, item.selectedPack, item.quantity),
      )
    }
  }
  return next
}

export function computeCartTotals(
  cart: CartItem[],
  stockOverrides: Record<string, number>,
  freeDeliveryThreshold = 0,
  deliveryFeeAmount = 0,
  pendingEntries?: StoredCartItem[],
): CartTotals {
  let cartCount = 0
  let cartSubtotal = 0
  const resolvedIds = new Set<string>()
  const remainingStockById = new Map<string, number>()

  for (const item of cart) {
    resolvedIds.add(item.product.id)
    const remaining = remainingStockById.has(item.product.id)
      ? (remainingStockById.get(item.product.id) ?? 0)
      : getEffectiveStock(item.product.id, item.product.stock, stockOverrides)
    if (remaining <= 0) continue
    const effectiveQty = Math.min(
      item.quantity,
      getMaxPackQuantity(remaining, item.product.unit, item.product.packOptions, item.selectedPack),
    )
    if (effectiveQty <= 0) continue
    remainingStockById.set(
      item.product.id,
      Math.max(0, remaining - getLineStockUnits(item.product, item.selectedPack, effectiveQty)),
    )
    cartCount += effectiveQty
    cartSubtotal += getCartItemUnitPrice(item) * effectiveQty
  }

  if (pendingEntries) {
    for (const entry of pendingEntries) {
      if (!resolvedIds.has(entry.id)) {
        cartCount += entry.quantity
      }
    }
  }

  const deliveryFee =
    cartSubtotal === 0 ||
    freeDeliveryThreshold <= 0 ||
    cartSubtotal >= freeDeliveryThreshold
      ? 0
      : deliveryFeeAmount
  const cartTotal = Math.max(0, cartSubtotal + deliveryFee)

  return {
    cartCount,
    cartSubtotal,
    deliveryFee,
    cartTotal,
  }
}
