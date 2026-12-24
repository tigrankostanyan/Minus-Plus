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
        url: 'data:text/javascript,export const Link = ({ to, children, ...rest }) => ({ $$typeof: Symbol.for("react.transitional.element"), type: "a", props: { href: to, ...rest, children }, key: null }); export const isRedirect = () => false; export const useRouter = () => ({ history: { location: { state: {} }, back() {} } }); export const useNavigate = () => () => {};',
        shortCircuit: true,
      }
    }
    if (specifier === 'lucide-react') {
      const icons = [
        'AlertCircle', 'ArrowLeft', 'ArrowRight', 'ChevronLeft', 'ChevronRight',
        'Heart', 'Loader2', 'Maximize2', 'Minus', 'Plus', 'Search', 'ShoppingBag',
        'ShoppingCart', 'Sparkles', 'Trash2', 'X', 'ZoomIn',
      ]
      const exports = icons.map((n) => `export const ${n} = () => null;`).join(' ')
      return { url: `data:text/javascript,${exports}`, shortCircuit: true }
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

const { getVariantProduct } = await import('../src/utils/cartHelpers.ts')
const { ProductGallery } = await import('../src/components/product/ProductGallery.tsx')
const { ProductSpecsTabs } = await import('../src/components/product/ProductSpecsTabs.tsx')
const { ProductCard } = await import('../src/components/product/ProductCard.tsx')
const { CompactProductRow } = await import('../src/components/product/CompactProductRow.tsx')
const { CartItemRow } = await import('../src/components/cart/CartItemRow.tsx')
const { WishlistItemRow } = await import('../src/components/wishlist/WishlistItemRow.tsx')
const { SearchAutocomplete } = await import('../src/components/layout/SearchAutocomplete.tsx')
const { ProductPurchaseBox } = await import('../src/components/product/ProductPurchaseBox.tsx')
const { copyTextToClipboard } = await import('../src/components/product/CopyableArticle.tsx')

// Parent intentionally carries oldPrice: 1500 so we prove it does not leak onto non-discounted v-1kg.
const MULTI_PRODUCT = {
  id: 'pm-rgwk289',
  slug: 'qa-teghayin-stougoum-heghouk-rgwk289',
  name: 'QA Տեղային ստուգում հեղուկ',
  category: 'tntesakan',
  categoryLabel: 'Տնտեսական',
  subcategory: 'lvatsqi-hamar',
  subcategoryLabel: 'Լվացքի համար',
  price: 1000,
  oldPrice: 1500,
  unit: '1 կգ',
  producer: 'Plus-Minus',
  stock: 1,
  image: '',
  gallery: [],
  description: '',
  specs: { origin: 'Հայաստան', weight: '1 կգ', storage: '', shelfLife: '' },
  packOptions: [],
  tags: [],
  variants: [
    { id: 'v-h1i9-1', label: '1 կգ', color: '#2563EB', stock: 1, sku: 'QA-LOCAL-1KG-24', unit: '1 կգ', description: 'Տեղային QA 1 կգ', price: 1000, image: '', images: [] },
    { id: 'v-h8z5-2', label: '3 կգ', color: '#FACC15', stock: 0, sku: 'QA-LOCAL-3KG-24', unit: '3 կգ', description: 'Տեղային QA 3 կգ', price: 2800, oldPrice: 3100, image: '', images: [] },
  ],
}

test('3 kg discounted variant shows -10%, 3 kg spec, Discount=Yes, placeholder, no empty img', () => {
  const v3 = MULTI_PRODUCT.variants[1]
  const sellable = getVariantProduct(MULTI_PRODUCT, v3)
  const galleryHtml = renderToStaticMarkup(
    React.createElement(ProductGallery, {
      name: `${MULTI_PRODUCT.name} — ${v3.label}`,
      images: [],
      price: sellable.price,
      oldPrice: sellable.oldPrice,
      unavailableLabel: 'Քանակն ավարտվել է',
    }),
  )
  assert.match(galleryHtml, /-10%/)
  assert.match(galleryHtml, /Քանակն ավարտվել է/)
  assert.match(galleryHtml, /Նկար առկա չէ/)
  assert.doesNotMatch(galleryHtml, /<img\b/)
  assert.doesNotMatch(galleryHtml, /src=""/)

  const specsHtml = renderToStaticMarkup(
    React.createElement(ProductSpecsTabs, { product: sellable, selectedPack: sellable.unit }),
  )
  assert.match(specsHtml, /Քաշ \/ ծավալ.*3 կգ/)
  assert.match(specsHtml, /Զեղչված ապրանք.*Այո/)
})

test('1 kg non-discounted variant does NOT inherit parent oldPrice discount', () => {
  const v1 = MULTI_PRODUCT.variants[0]
  const sellable = getVariantProduct(MULTI_PRODUCT, v1)
  assert.equal(sellable.oldPrice, undefined)

  const galleryHtml = renderToStaticMarkup(
    React.createElement(ProductGallery, {
      name: `${MULTI_PRODUCT.name} — ${v1.label}`,
      images: [],
      price: sellable.price,
      oldPrice: sellable.oldPrice,
    }),
  )
  assert.doesNotMatch(galleryHtml, /-\d+%/)
  assert.doesNotMatch(galleryHtml, /<img\b/)

  const specsHtml = renderToStaticMarkup(
    React.createElement(ProductSpecsTabs, { product: sellable, selectedPack: sellable.unit }),
  )
  assert.match(specsHtml, /Քաշ \/ ծավալ.*1 կգ/)
  assert.match(specsHtml, /Զեղչված ապրանք.*Ոչ/)
})

test('single-variant product keeps selectedPack weight and discount display', () => {
  const single = {
    id: 'single-1',
    slug: 'single-1',
    name: 'Միատարբերակ',
    category: 'c',
    categoryLabel: 'C',
    subcategory: '',
    subcategoryLabel: '',
    price: 1800,
    oldPrice: 2000,
    unit: '400 գ',
    producer: 'Plus-Minus',
    stock: 3,
    image: '',
    gallery: [],
    description: '',
    specs: { origin: 'Հայաստան', weight: '400 գ', storage: '', shelfLife: '' },
    packOptions: ['200 գ', '400 գ'],
    tags: [],
  }
  const galleryHtml = renderToStaticMarkup(
    React.createElement(ProductGallery, { name: single.name, images: [], price: single.price, oldPrice: single.oldPrice }),
  )
  assert.match(galleryHtml, /-10%/)
  const specsHtml = renderToStaticMarkup(
    React.createElement(ProductSpecsTabs, { product: single, selectedPack: '200 գ' }),
  )
  assert.match(specsHtml, /Քաշ \/ ծավալ.*200 գ/)
  assert.match(specsHtml, /Զեղչված ապրանք.*Այո/)
})

test('imageless product renders zero img src="" across card, row, cart, wishlist, and search', () => {
  const imageless = { ...MULTI_PRODUCT, variants: undefined, oldPrice: undefined }
  const surfaces = [
    ['ProductCard', React.createElement(ProductCard, { product: imageless })],
    ['CompactProductRow', React.createElement(CompactProductRow, { product: imageless })],
    ['CartItemRow', React.createElement(CartItemRow, { item: { product: imageless, quantity: 1, selectedPack: '1 կգ' }, rowKey: 'k' })],
    ['WishlistItemRow', React.createElement(WishlistItemRow, { product: imageless })],
    ['SearchAutocomplete', React.createElement(SearchAutocomplete, { open: true, query: 'QA', category: 'all', matches: [imageless], quickQueries: [], activeIndex: -1, onHoverIndex() {}, onSelectProduct() {}, onSelectQuickQuery() {}, onViewAll() {} })],
  ]
  for (const [label, el] of surfaces) {
    const html = renderToStaticMarkup(el)
    assert.doesNotMatch(html, /src=""/, `${label} rendered empty img src=""`)
    assert.doesNotMatch(html, /<img\b/, `${label} rendered an img tag for an imageless product`)
  }
})

test('ProductPurchaseBox renders copyable truncated variant SKU without slug or dbId', () => {
  const html1 = renderToStaticMarkup(
    React.createElement(ProductPurchaseBox, { product: { ...MULTI_PRODUCT, dbId: 3 }, selectedVariantId: 'v-h1i9-1' }),
  )
  assert.match(html1, /<button[^>]*data-article="QA-LOCAL-1KG-24"/)
  assert.match(html1, /Արտիկուլ՝/)
  assert.match(html1, /truncate[^>]*>QA-LOCAL-1KG-24</)
  assert.match(html1, /<svg\b/)
  assert.doesNotMatch(html1, /qa-teghayin-stougoum-heghouk-rgwk289/)
  assert.doesNotMatch(html1, /ID՝/)

  const html3 = renderToStaticMarkup(
    React.createElement(ProductPurchaseBox, { product: { ...MULTI_PRODUCT, dbId: 3 }, selectedVariantId: 'v-h8z5-2' }),
  )
  assert.match(html3, /<button[^>]*data-article="QA-LOCAL-3KG-24"/)
  assert.match(html3, /truncate[^>]*>QA-LOCAL-3KG-24</)
})

test('ProductPurchaseBox falls back to short public id for SKU-less product and keeps full long SKU', () => {
  const soap = {
    ...MULTI_PRODUCT,
    id: 'pm-r699b51',
    dbId: 1,
    slug: 'pordznakan-ochar-100-g-r699b51',
    variants: undefined,
  }
  const soapHtml = renderToStaticMarkup(React.createElement(ProductPurchaseBox, { product: soap }))
  assert.match(soapHtml, /data-article="pm-r699b51"/)
  assert.doesNotMatch(soapHtml, /pordznakan-ochar-100-g-r699b51/)
  assert.doesNotMatch(soapHtml, /ID՝/)

  const longSku = 'PM-VERY-LONG-SUPPLIER-SKU-2026-AROMATIC-WASHING-GEL-4000G'
  const longHtml = renderToStaticMarkup(
    React.createElement(ProductPurchaseBox, {
      product: { ...MULTI_PRODUCT, variants: [{ ...MULTI_PRODUCT.variants[0], sku: longSku }] },
      selectedVariantId: 'v-h1i9-1',
    }),
  )
  assert.match(longHtml, new RegExp(`data-article="${longSku}"`))
  assert.match(longHtml, new RegExp(`title="${longSku}"`))
  assert.match(longHtml, new RegExp(`truncate[^>]*>${longSku}<`))
})

test('copyTextToClipboard writes full text and reports failure cleanly', async () => {
  const origNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const origDoc = Object.getOwnPropertyDescriptor(globalThis, 'document')
  let copied = ''
  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { clipboard: { writeText: async (t) => { copied = t } } },
    })
    assert.equal(await copyTextToClipboard('PM-FULL-SKU-12345'), true)
    assert.equal(copied, 'PM-FULL-SKU-12345')

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { clipboard: { writeText: async () => { throw new Error('denied') } } },
    })
    Object.defineProperty(globalThis, 'document', { configurable: true, value: undefined })
    assert.equal(await copyTextToClipboard('PM-FULL-SKU-12345'), false)
  } finally {
    if (origNav) Object.defineProperty(globalThis, 'navigator', origNav)
    else delete globalThis.navigator
    if (origDoc) Object.defineProperty(globalThis, 'document', origDoc)
    else delete globalThis.document
  }
})
