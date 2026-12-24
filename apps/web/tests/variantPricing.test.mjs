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
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file://') &&
      !/\.[a-z]+$/i.test(specifier)
    ) {
      const target = path.resolve(path.dirname(fileURLToPath(context.parentURL)), `${specifier}.ts`)
      return { url: pathToFileURL(target).href, shortCircuit: true }
    }
    return nextResolve(specifier, context)
  },
})

const {
  addProductToStoredCart,
  computeCartTotals,
  resolveCartItems,
  getCartItemUnitPrice,
  getVariantProduct,
} = await import('../src/utils/cartHelpers.ts')
const { reconcileSyncedCartEntries } = await import('../src/store/shopSyncReconcile.ts')

function bleach() {
  return {
    id: 'pm-c7e082b',
    slug: 'top-3in1',
    name: 'Top 3in1 սպիտակեցնող հեղուկ',
    price: 850,
    unit: '1 կգ',
    packOptions: ['1 կգ'],
    stock: 8,
    category: 'x',
    image: '/1.webp',
    description: 'base',
    variants: [
      { id: 'v-1kg', label: '1 կգ', color: '#FFFFFF', stock: 5, price: 850, unit: '1 կգ' },
      { id: 'v-4kg', label: '4 կգ', color: '#FFFFFF', stock: 3, price: 1250, unit: '4 կգ', image: '/4.webp' },
      { id: 'v-0', label: '9 կգ', color: '#FFFFFF', stock: 0, price: 2500, unit: '9 կգ' },
    ],
  }
}

test('selected variant carries its own price, unit, image and stock into the cart', () => {
  const product = bleach()
  const result = addProductToStoredCart([], product, 1, {}, undefined, 'v-4kg')
  assert.equal(result.status, 'added')
  assert.deepEqual(result.nextEntries.map((e) => [e.id, e.variantId, e.selectedPack]), [
    ['pm-c7e082b', 'v-4kg', '4 կգ'],
  ])
  const cache = new Map([[product.id, product]])
  const items = resolveCartItems(result.nextEntries, cache)
  assert.equal(getCartItemUnitPrice(items[0]), 1250)
  assert.equal(items[0].product.unit, '4 կգ')
  assert.equal(items[0].product.image, '/4.webp')
  assert.equal(computeCartTotals(items, {}).cartSubtotal, 1250)
})

test('two sizes make two lines; the same size from another entry merges quantity', () => {
  const product = bleach()
  let r = addProductToStoredCart([], product, 1, {}, undefined, 'v-1kg')
  r = addProductToStoredCart(r.nextEntries, product, 1, {}, undefined, 'v-4kg')
  r = addProductToStoredCart(r.nextEntries, product, 1, {}, undefined, 'v-4kg')
  assert.equal(r.nextEntries.length, 2)
  assert.equal(r.nextEntries.find((e) => e.variantId === 'v-4kg').quantity, 2)
  const items = resolveCartItems(r.nextEntries, new Map([[product.id, product]]))
  assert.equal(computeCartTotals(items, {}).cartSubtotal, 850 + 2 * 1250)
})

test('zero-stock variant cannot be added, others still can', () => {
  const product = bleach()
  assert.equal(addProductToStoredCart([], product, 1, {}, undefined, 'v-0').status, 'out-of-stock')
  assert.equal(addProductToStoredCart([], product, 1, {}, undefined, 'v-1kg').status, 'added')
})

test('stock cap is per variant', () => {
  const product = bleach()
  let r = { nextEntries: [] }
  for (let i = 0; i < 5; i++) r = addProductToStoredCart(r.nextEntries, product, 1, {}, undefined, 'v-4kg')
  assert.equal(r.nextEntries[0].quantity, 3)
})

test('variant with other unit and no price is unpriced, never inherits product price', () => {
  const product = bleach()
  product.variants = [{ id: 'v-x', label: '5 կգ', color: '#FFFFFF', stock: 4, unit: '5 կգ' }]
  assert.equal(getVariantProduct(product, product.variants[0]).price, 0)
  assert.equal(addProductToStoredCart([], product, 1, {}, undefined, 'v-x').status, 'invalid-price')
})

test('variant without selling fields keeps product object identity', () => {
  const product = bleach()
  const plain = { id: 'v-p', label: 'Կիտրոն', color: '#FF0', stock: 2 }
  assert.equal(getVariantProduct(product, plain), product)
})

test('reconcileSyncedCartEntries preserves size variant selectedPack and drops removed variant', () => {
  const product = bleach()
  const synced = reconcileSyncedCartEntries(
    [
      { id: 'pm-c7e082b', quantity: 2, selectedPack: '4 կգ', variantId: 'v-4kg' },
      { id: 'pm-c7e082b', quantity: 1, selectedPack: '2 կգ', variantId: 'v-deleted' },
    ],
    ['pm-c7e082b'],
    [product],
  )
  assert.deepEqual(synced.nextEntries, [
    { id: 'pm-c7e082b', quantity: 2, selectedPack: '4 կգ', variantId: 'v-4kg' },
  ])
  assert.equal(synced.entriesChanged, true)

  const unchanged = reconcileSyncedCartEntries(
    [{ id: 'pm-c7e082b', quantity: 2, selectedPack: '4 կգ', variantId: 'v-4kg' }],
    ['pm-c7e082b'],
    [product],
  )
  assert.equal(unchanged.entriesChanged, false)
  assert.deepEqual(unchanged.nextEntries, [
    { id: 'pm-c7e082b', quantity: 2, selectedPack: '4 կգ', variantId: 'v-4kg' },
  ])
})
