import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'

const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src')

function resolveLocalModule(basePath) {
  for (const candidate of [basePath, `${basePath}.ts`, `${basePath}.tsx`]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate
    }
  }
  return basePath
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@tanstack/react-router') {
      return {
        url: 'data:text/javascript,export const Link = ({ to, children, ...rest }) => ({ $$typeof: Symbol.for("react.transitional.element"), type: "a", props: { href: to, ...rest, children }, key: null }); export const isRedirect = () => false; export const useRouter = () => ({});',
        shortCircuit: true,
      }
    }
    if (specifier === 'lucide-react') {
      return {
        url: 'data:text/javascript,export const Heart = () => null; export const Loader2 = () => null; export const Minus = () => null; export const Plus = () => null; export const ShoppingBag = () => null; export const ShoppingCart = () => null;',
        shortCircuit: true,
      }
    }
    if (specifier.startsWith('~/')) {
      const target = resolveLocalModule(path.join(srcRoot, specifier.slice(2)))
      return { url: pathToFileURL(target).href, shortCircuit: true }
    }
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL))
      const target = resolveLocalModule(path.resolve(parentDir, specifier))
      if (target.endsWith('.ts') || target.endsWith('.tsx')) {
        return { url: pathToFileURL(target).href, shortCircuit: true }
      }
    }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file:') && (url.endsWith('.tsx') || url.endsWith('.ts'))) {
      const source = fs
        .readFileSync(fileURLToPath(url), 'utf8')
        .replaceAll('import.meta.env', '({})')
      const { outputText } = ts.transpileModule(source, {
        fileName: url,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      })
      return { format: 'module', source: outputText, shortCircuit: true }
    }
    return nextLoad(url, context)
  },
})

const { shopStore } = await import('../src/store/shopStore.ts')
const { ProductPurchaseBox } = await import('../src/components/product/ProductPurchaseBox.tsx')

function makeProduct(overrides = {}) {
  return {
    id: 'butter-400g',
    sku: 'butter-400g',
    slug: 'butter-400g',
    name: 'Կարագ 400 գ',
    price: 2000,
    unit: '400 գ',
    packOptions: ['200 գ', '400 գ'],
    stock: 1,
    category: 'dairy',
    image: '',
    gallery: [],
    description: '',
    ...overrides,
  }
}

test('BUG-10 UI: ProductPurchaseBox allows sequential addition of two 200g packs from one 400g stock unit', () => {
  const product = makeProduct()

  // Node 26 exposes globalThis.navigator with onLine === undefined, which shopActions
  // treats as offline. Stub navigator.onLine = true for the duration of the test.
  const origNavigatorDesc =
    typeof navigator !== 'undefined' ? Object.getOwnPropertyDescriptor(navigator, 'onLine') : null
  if (typeof navigator !== 'undefined') {
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
  }

  // In SSR static markup, React's useSyncExternalStore reads getServerSnapshot.
  // Mirror the live hydrated snapshot so the rendered output reflects each sequential addToCart.
  const origGetServerSnapshot = shopStore.getServerSnapshot
  shopStore.getServerSnapshot = () => ({ ...shopStore.getSnapshot(), hydrated: true })

  try {
    shopStore.actions.clearCart()

    const renderBox = () =>
      renderToStaticMarkup(
        React.createElement(ProductPurchaseBox, {
          product,
          selectedPack: '200 գ',
          onSelectPack: () => {},
        }),
      )

    // Empty cart: 2 × 200g packs available from 1 × 400g stock unit
    const html0 = renderBox()
    assert.match(html0, /պահեստում՝ 2 հատ/)
    assert.match(html0, /Ավելացնել զամբյուղի մեջ/)
    assert.doesNotMatch(html0, /Առավելագույնը զամբյուղում է/)

    // After 1st 200g pack added: 1 × 200g pack MUST still be addable and button NOT disabled
    shopStore.actions.addToCart(product, 1, '200 գ')
    const html1 = renderBox()
    assert.match(html1, /պահեստում՝ 1 հատ/)
    assert.match(html1, /1 հատ արդեն զամբյուղում/)
    assert.match(html1, /Ավելացնել զամբյուղի մեջ/)
    assert.doesNotMatch(html1, /Առավելագույնը զամբյուղում է/)
    assert.doesNotMatch(html1, /<button[^>]*disabled=""[^>]*><span>Ավելացնել զամբյուղի մեջ<\/span><\/button>/)

    // After 2nd 200g pack added: full stock consumed, button IS disabled at cap
    shopStore.actions.addToCart(product, 1, '200 գ')
    const html2 = renderBox()
    assert.match(html2, /Ամբողջ հասանելի քանակը զամբյուղում է/)
    assert.match(html2, /2 հատ արդեն զամբյուղում/)
    assert.match(html2, /Առավելագույնը զամբյուղում է/)
    assert.match(html2, /<button[^>]*disabled=""[^>]*><span>Առավելագույնը զամբյուղում է<\/span><\/button>/)
  } finally {
    shopStore.actions.clearCart()
    shopStore.getServerSnapshot = origGetServerSnapshot
    if (typeof navigator !== 'undefined') {
      if (origNavigatorDesc) Object.defineProperty(navigator, 'onLine', origNavigatorDesc)
      else delete navigator.onLine
    }
  }
})

test('QA: product title pack size follows the selected pack', () => {
  const product = makeProduct()
  const render = (selectedPack) =>
    renderToStaticMarkup(
      React.createElement(ProductPurchaseBox, { product, selectedPack, onSelectPack: () => {} }),
    )
  assert.match(render('200 գ'), /<h1[^>]*>Կարագ 200 գ<\/h1>/)
  assert.match(render('400 գ'), /<h1[^>]*>Կարագ 400 գ<\/h1>/)
})
