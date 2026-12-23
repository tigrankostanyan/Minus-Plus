import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src')
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('~/')) {
      const target = path.join(srcRoot, specifier.slice(2))
      const withExt = target.endsWith('.ts') ? target : `${target}.ts`
      return { url: pathToFileURL(withExt).href, shortCircuit: true }
    }
    return nextResolve(specifier, context)
  },
})

const {
  addMultipleProductsToStoredCart,
  addProductToStoredCart,
  computeCartTotals,
} = await import('../src/utils/cartHelpers.ts')
const { buildLiveOrderItems } = await import('../src/components/cart/checkout/types.ts')

function makeProduct(overrides = {}) {
  return {
    id: 'p-400g',
    sku: 'p-400g',
    slug: 'butter-400g',
    name: 'Կարագ',
    price: 2000,
    unit: '400 գ',
    packOptions: ['200 գ', '400 գ'],
    stock: 1,
    category: 'dairy',
    image: '',
    ...overrides,
  }
}

test('BUG-10: allows sequential addition of two 200g packs from one 400g stock unit and blocks the third', () => {
  const product = makeProduct({ unit: '400 գ', packOptions: ['200 գ', '400 գ'], stock: 1 })

  const first = addProductToStoredCart([], product, 1, {}, '200 գ')
  assert.equal(first.status, 'added')
  assert.equal(first.addedQty, 1)
  assert.deepEqual(first.nextEntries, [{ id: 'p-400g', quantity: 1, selectedPack: '200 գ' }])

  const second = addProductToStoredCart(first.nextEntries, product, 1, {}, '200 գ')
  assert.equal(second.status, 'added')
  assert.equal(second.addedQty, 1)
  assert.deepEqual(second.nextEntries, [{ id: 'p-400g', quantity: 2, selectedPack: '200 գ' }])

  const third = addProductToStoredCart(second.nextEntries, product, 1, {}, '200 գ')
  assert.equal(third.status, 'at-cap')
  assert.equal(third.addedQty, 0)
  assert.deepEqual(third.nextEntries, second.nextEntries)
})

test('BUG-10: clamps oversized incremental add and respects stock used by other packs of the same product', () => {
  const product = makeProduct({ unit: '400 գ', packOptions: ['200 գ', '400 գ'], stock: 2 })

  // 1 × 400g already uses 1 stock unit, leaving 1 stock unit => max 2 × 200g
  const start = [{ id: 'p-400g', quantity: 1, selectedPack: '400 գ' }]
  const add1 = addProductToStoredCart(start, product, 1, {}, '200 գ')
  assert.equal(add1.status, 'added')
  assert.equal(add1.addedQty, 1)

  // Requesting 3 more 200g should clamp to 1 (total 2 × 200g + 1 × 400g = 2 stock units)
  const addMore = addProductToStoredCart(add1.nextEntries, product, 3, {}, '200 գ')
  assert.equal(addMore.status, 'clamped')
  assert.equal(addMore.addedQty, 1)
  const line200 = addMore.nextEntries.find((e) => e.selectedPack === '200 գ')
  assert.equal(line200?.quantity, 2)

  // Any further 200g add must be at-cap
  const atCap = addProductToStoredCart(addMore.nextEntries, product, 1, {}, '200 գ')
  assert.equal(atCap.status, 'at-cap')
  assert.equal(atCap.addedQty, 0)
})

test('Product color variants maintain separate cart lines and independent per-variant stock', () => {
  const product = makeProduct({
    id: 'abc-liquid',
    unit: 'հատ',
    packOptions: [],
    stock: 3,
    variants: [
      { id: 'v-sea', label: 'Ծովային', color: '#2563EB', stock: 2, slideIndex: 0 },
      { id: 'v-lemon', label: 'Լիմոն', color: '#FACC15', stock: 1, slideIndex: 1 },
      { id: 'v-apple', label: 'Խնձոր', color: '#16A34A', stock: 0, slideIndex: 2 },
    ],
  })

  const outOfStock = addProductToStoredCart([], product, 1, {}, undefined, 'v-apple')
  assert.equal(outOfStock.status, 'out-of-stock')

  const sea1 = addProductToStoredCart([], product, 2, {}, undefined, 'v-sea')
  assert.equal(sea1.status, 'added')
  assert.equal(sea1.addedQty, 2)
  assert.equal(sea1.variant?.id, 'v-sea')

  // Sea is now at cap (2/2), but Lemon still has 1 in stock!
  const seaCap = addProductToStoredCart(sea1.nextEntries, product, 1, {}, undefined, 'v-sea')
  assert.equal(seaCap.status, 'at-cap')

  const lemon1 = addProductToStoredCart(sea1.nextEntries, product, 1, {}, undefined, 'v-lemon')
  assert.equal(lemon1.status, 'added')
  assert.equal(lemon1.nextEntries.length, 2)
  assert.deepEqual(
    lemon1.nextEntries.map((e) => ({ variantId: e.variantId, quantity: e.quantity })),
    [
      { variantId: 'v-sea', quantity: 2 },
      { variantId: 'v-lemon', quantity: 1 },
    ],
  )
})

test('blocks zero-priced products from cart addition, totals, and checkout payload', () => {
  const zeroPriced = makeProduct({ id: 'p-zero', price: 0, stock: 10, unit: 'հատ', packOptions: [] })
  const priced = makeProduct({ id: 'p-ok', price: 680, stock: 10, unit: 'հատ', packOptions: [] })

  const single = addProductToStoredCart([], zeroPriced, 1, {})
  assert.equal(single.status, 'invalid-price')
  assert.equal(single.addedQty, 0)
  assert.deepEqual(single.nextEntries, [])

  const multi = addMultipleProductsToStoredCart([], [zeroPriced, priced], {})
  assert.equal(multi.addedCount, 1)
  assert.deepEqual(multi.nextEntries.map((e) => e.id), ['p-ok'])

  const mixedCart = [
    { product: zeroPriced, quantity: 3, selectedPack: 'հատ' },
    { product: priced, quantity: 1, selectedPack: 'հատ' },
  ]
  const totals = computeCartTotals(mixedCart, {}, 10000, 800)
  assert.equal(totals.cartCount, 1)
  assert.equal(totals.cartSubtotal, 680)

  const live = buildLiveOrderItems(mixedCart, {})
  assert.equal(live.totalItemsCount, 1)
  assert.deepEqual(live.items.map((i) => i.productId), ['p-ok'])
})
