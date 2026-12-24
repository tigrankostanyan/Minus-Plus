import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'

const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src')

function resolveLocalModule(basePath) {
  for (const candidate of [basePath, `${basePath}.ts`, `${basePath}.tsx`]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate
  }
  return basePath
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('~/')) {
      return { url: pathToFileURL(resolveLocalModule(path.join(srcRoot, specifier.slice(2)))).href, shortCircuit: true }
    }
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) {
      const target = resolveLocalModule(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier))
      if (target.endsWith('.ts') || target.endsWith('.tsx')) {
        return { url: pathToFileURL(target).href, shortCircuit: true }
      }
    }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file:') && (url.endsWith('.tsx') || url.endsWith('.ts'))) {
      const source = fs.readFileSync(fileURLToPath(url), 'utf8').replaceAll('import.meta.env', '({})')
      const { outputText } = ts.transpileModule(source, {
        fileName: url,
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
      })
      return { format: 'module', source: outputText, shortCircuit: true }
    }
    return nextLoad(url, context)
  },
})

const {
  buildReceiptDataFromOrder,
  buildReceiptFilename,
  formatReceiptItemSubtitle,
} = await import('../src/utils/receiptData.ts')

test('formatReceiptItemSubtitle deduplicates matching variant/pack and formats quantity × price', () => {
  assert.equal(
    formatReceiptItemSubtitle({ variantLabel: '3 կգ', selectedPack: '3 կգ', quantity: 1, unitPrice: 4500 }),
    '3 կգ · 1 × 4,500\u00A0֏',
  )
  assert.equal(
    formatReceiptItemSubtitle({ variantLabel: 'Հապալաս', selectedPack: '500 մլ', quantity: 1, unitPrice: 680 }),
    'Հապալաս · 500 մլ · 1 × 680\u00A0֏',
  )
  assert.equal(
    formatReceiptItemSubtitle({ variantLabel: null, selectedPack: '1 հատ', quantity: 2, unitPrice: 1250 }),
    '1 հատ · 2 × 1,250\u00A0֏',
  )
})

test('buildReceiptFilename formats confirmed order-numbered filenames cleanly', () => {
  assert.equal(buildReceiptFilename('#PM-315700'), 'plus-minus-check-PM-315700.png')
  assert.equal(buildReceiptFilename('PM-606328'), 'plus-minus-check-PM-606328.png')
})

test('buildReceiptDataFromOrder preserves totals, items, and confirmed order number', () => {
  const contact = {
    companyName: 'Plus-Minus',
    phone: '+37410500888',
    address: 'Ազատության հրպ. 1, Ք․ Արթիկ',
    email: 'info@plusminus.am',
    freeDeliveryThreshold: 0,
    deliveryFee: 0,
    defaultDeliveryDistrict: 'Ք․ Արթիկ',
    deliveryDistricts: ['Ք․ Արթիկ'],
  }

  const orderData = buildReceiptDataFromOrder(
    {
      id: 'PM-315700',
      createdAt: '2026-12-24T19:13:04.000Z',
      customerName: 'Արամ',
      phone: '091234567',
      address: 'Մեղրաշեն',
      deliveryDistrict: 'Մեղրաշեն',
      payment: 'cash',
      subtotal: 680,
      deliveryFee: 850,
      deliveryDistanceKm: 8.5,
      total: 1530,
      itemCount: 1,
      status: 'PENDING_APPROVAL',
      items: [
        {
          productName: 'Orchid Automatic',
          selectedPack: '3 կգ',
          variantLabel: '3 կգ',
          quantity: 1,
          unitPrice: 4500,
          lineTotal: 4500,
        },
      ],
    },
    contact,
  )
  assert.equal(orderData.storeName, 'Plus-Minus')
  assert.equal(orderData.orderNumber, 'PM-315700')
  assert.equal(orderData.subtotal, 680)
  assert.equal(orderData.deliveryFee, 850)
  assert.equal(orderData.total, 1530)
  assert.equal(orderData.items[0].subtitle, '3 կգ · 1 × 4,500\u00A0֏')
  assert.equal(orderData.address, 'Մեղրաշեն')
})

test('CheckoutConfirmStep never exposes receipt download before order confirmation', () => {
  const source = fs.readFileSync(
    path.join(srcRoot, 'components/cart/checkout/CheckoutConfirmStep.tsx'),
    'utf8',
  )
  assert.doesNotMatch(source, /downloadReceiptPng/)
  assert.doesNotMatch(source, /Ներբեռնել չեկը/)
  assert.doesNotMatch(source, /<ul/)
})

test('cart and checkout never silently autofill delivery address from background device geolocation', () => {
  const cartSummary = fs.readFileSync(
    path.join(srcRoot, 'components/cart/CartSummaryCard.tsx'),
    'utf8',
  )
  const checkoutFlow = fs.readFileSync(
    path.join(srcRoot, 'components/cart/checkout/useCheckoutFlow.ts'),
    'utf8',
  )
  const receiptDraw = fs.readFileSync(path.join(srcRoot, 'utils/receiptDraw.ts'), 'utf8')
  assert.doesNotMatch(cartSummary, /syncFromDeviceLocationIfEmpty/)
  assert.doesNotMatch(checkoutFlow, /syncFromDeviceLocationIfEmpty/)
  assert.match(receiptDraw, /Առաքման հասցե՝/)
})
