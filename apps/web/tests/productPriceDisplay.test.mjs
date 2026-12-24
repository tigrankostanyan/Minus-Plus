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
      const icons = ['AlertCircle', 'ArrowRight', 'ChevronLeft', 'ChevronRight', 'Heart', 'Loader2', 'Minus', 'Plus', 'Search', 'ShoppingBag', 'ShoppingCart', 'Sparkles']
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

const { ProductCard } = await import('../src/components/product/ProductCard.tsx')
const { ProductPurchaseBox } = await import('../src/components/product/ProductPurchaseBox.tsx')
const { CompactProductRow } = await import('../src/components/product/CompactProductRow.tsx')
const { SearchAutocomplete } = await import('../src/components/layout/SearchAutocomplete.tsx')

const UNPRICED_PRODUCT = {
  id: 'pm-unpriced-1',
  sku: 'pm-unpriced-1',
  slug: 'unpriced-item',
  name: 'Fino սպասքի սպունգ',
  category: 'tntesakan',
  categoryLabel: 'Տնտեսական',
  subcategory: 'spoung',
  subcategoryLabel: 'Սպունգ',
  price: 0,
  oldPrice: 500,
  unit: '1 հատ',
  producer: 'Fino',
  stock: 15,
  image: '/images/products/large/test.webp',
  gallery: ['/images/products/large/test.webp'],
  description: '',
  specs: { weight: '', origin: '', shelfLife: '', storage: '' },
  packOptions: ['1 հատ'],
  tags: [],
}

test('PM-03: unpriced product renders one clear state and never 0 AMD or -100%', () => {
  const cardHtml = renderToStaticMarkup(React.createElement(ProductCard, { product: UNPRICED_PRODUCT }))
  assert.equal((cardHtml.match(/Գինը նշված չէ/g) || []).length, 1)
  assert.doesNotMatch(cardHtml, /0\s*֏/)
  assert.doesNotMatch(cardHtml, /-100%/)
  assert.doesNotMatch(cardHtml, /500\s*֏/)
  assert.match(cardHtml, /Անհասանելի է/)

  const boxHtml = renderToStaticMarkup(React.createElement(ProductPurchaseBox, { product: UNPRICED_PRODUCT }))
  assert.equal((boxHtml.match(/Գինը նշված չէ/g) || []).length, 1)
  assert.doesNotMatch(boxHtml, /0\s*֏/)
  assert.doesNotMatch(boxHtml, /500\s*֏/)
  assert.match(boxHtml, /Անհասանելի է/)

  const rowHtml = renderToStaticMarkup(React.createElement(CompactProductRow, { product: UNPRICED_PRODUCT }))
  assert.equal((rowHtml.match(/Գինը նշված չէ/g) || []).length, 1)
  assert.doesNotMatch(rowHtml, /0\s*֏/)
  assert.doesNotMatch(rowHtml, /500\s*֏/)

  const searchHtml = renderToStaticMarkup(
    React.createElement(SearchAutocomplete, {
      open: true,
      query: 'Fino',
      category: 'all',
      matches: [UNPRICED_PRODUCT],
      totalMatches: 1,
      quickQueries: [],
      activeIndex: -1,
      onHoverIndex: () => {},
      onSelectProduct: () => {},
      onSelectQuickQuery: () => {},
      onViewAll: () => {},
    }),
  )
  assert.match(searchHtml, /Գինը նշված չէ/)
  assert.doesNotMatch(searchHtml, /0\s*֏/)
  assert.doesNotMatch(searchHtml, /500\s*֏/)
})
