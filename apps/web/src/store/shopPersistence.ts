import type { CartItem, Product, StoredCartItem } from '~/types/shop'
import { EMPTY_CART_ENTRIES, EMPTY_WISHLIST } from './shopTypes'

export function areCartItemsEqual(a: CartItem[], b: CartItem[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].product !== b[i].product ||
      a[i].quantity !== b[i].quantity ||
      a[i].selectedPack !== b[i].selectedPack ||
      a[i].variantId !== b[i].variantId ||
      a[i].variant !== b[i].variant
    ) {
      return false
    }
  }
  return true
}

export function areProductArraysEqual(a: Product[], b: Product[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

export function sanitizeStoredCart(raw: unknown): { entries: StoredCartItem[]; migrated: boolean } {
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
    if (!id || typeof rawQty !== 'number' || !Number.isFinite(rawQty) || rawQty <= 0) {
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

    const variantId =
      typeof record.variantId === 'string' && record.variantId.trim()
        ? record.variantId.trim().slice(0, 64)
        : undefined
    if (record.variantId !== undefined && variantId !== record.variantId) {
      migrated = true
    }

    const keys = Object.keys(record)
    const allowedCount =
      2 + (selectedPack !== undefined ? 1 : 0) + (variantId !== undefined ? 1 : 0)
    if (keys.length !== allowedCount || !('id' in record) || !('quantity' in record)) {
      migrated = true
    }

    const dedupeKey = `${id}::${selectedPack ?? ''}::${variantId ?? ''}`
    const existing = byKey.get(dedupeKey)
    if (existing) {
      migrated = true
      existing.quantity += qty
    } else {
      byKey.set(dedupeKey, {
        id,
        quantity: qty,
        ...(selectedPack ? { selectedPack } : {}),
        ...(variantId ? { variantId } : {}),
      })
    }
  }

  if (byKey.size === 0) {
    return { entries: EMPTY_CART_ENTRIES, migrated: migrated || raw.length > 0 }
  }

  return { entries: Array.from(byKey.values()), migrated }
}

export function sanitizeWishlist(raw: unknown): { ids: string[]; cleaned: boolean } {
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
