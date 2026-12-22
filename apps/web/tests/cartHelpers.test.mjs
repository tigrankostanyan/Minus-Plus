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

const { addProductToStoredCart } = await import('../src/utils/cartHelpers.ts')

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
