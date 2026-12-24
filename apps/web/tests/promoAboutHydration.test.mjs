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
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate
    }
  }
  return basePath
}

registerHooks({
  resolve(specifier, context, nextResolve) {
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

const {
  filterPublishedCategories,
  isPublishedHeroSlide,
  resolveHeroSlideLabel,
  resolveHeroSlideTarget,
} = await import('../src/utils/promoTargets.ts')
const { buildAboutPageData } = await import('../src/components/about/aboutContent.ts')

test('PM-05: isPublishedHeroSlide and resolveHeroSlideTarget handle categories, subcategories, deals, and empty states', () => {
  const categories = [
    {
      slug: 'tntesakan',
      name: 'Տնտեսական',
      itemCount: 46,
      subcategories: [
        {
          slug: 'spasqi-hamar',
          name: 'Սպասքի համար',
          itemCount: 11,
          subcategories: [
            { slug: 'spasq-lvanalou-mijots', name: 'Սպասք լվանալու միջոց', itemCount: 6 },
            { slug: 'empty-leaf', name: 'Դատարկ', itemCount: 0 },
          ],
        },
        { slug: 'empty-sub', name: 'Դատարկ ենթաբաժին', itemCount: 0 },
      ],
    },
    { slug: 'snndamterq', name: 'Սննդամթերք', itemCount: 0, subcategories: [] },
  ]

  assert.equal(
    isPublishedHeroSlide({ id: 's1', title: 'Բաց', subtitle: '', badge: '', bgColor: '', image: '', category: '' }, categories),
    false,
  )
  assert.equal(
    isPublishedHeroSlide({ id: 's2', title: 'Սնունդ', subtitle: '', badge: '', bgColor: '', image: '', category: 'snndamterq' }, categories),
    false,
  )
  assert.equal(
    isPublishedHeroSlide({ id: 's3', title: 'mmmm', subtitle: '', badge: '', bgColor: '', image: '', category: 'tntesakan' }, categories),
    false,
  )
  assert.equal(
    isPublishedHeroSlide({ id: 's4', title: 'Ակտիվ', subtitle: '', badge: '', bgColor: '', image: '', category: 'tntesakan', isActive: true }, categories),
    true,
  )
  assert.equal(
    isPublishedHeroSlide({ id: 's5', title: 'Անջատված', subtitle: '', badge: '', bgColor: '', image: '', category: 'tntesakan', isActive: false }, categories),
    false,
  )
  assert.deepEqual(
    resolveHeroSlideTarget({ id: 's6', title: 'Սպասք', subtitle: '', badge: '', bgColor: '', image: '', category: 'tntesakan/spasq-lvanalou-mijots' }, categories),
    { category: 'tntesakan', subcategory: 'spasq-lvanalou-mijots' },
  )
  assert.deepEqual(
    resolveHeroSlideTarget({ id: 's7', title: 'Սպասք', subtitle: '', badge: '', bgColor: '', image: '', category: 'spasqi-hamar' }, categories),
    { category: 'tntesakan', subcategory: 'spasqi-hamar' },
  )
  assert.equal(
    resolveHeroSlideTarget({ id: 's8', title: 'Դատարկ', subtitle: '', badge: '', bgColor: '', image: '', category: 'tntesakan/empty-leaf' }, categories),
    undefined,
  )
  assert.equal(
    resolveHeroSlideTarget({ id: 's9', title: 'Զեղչ', subtitle: '', badge: '', bgColor: '', image: '', category: 'deals' }, categories, false),
    undefined,
  )
  assert.deepEqual(
    resolveHeroSlideTarget({ id: 's9', title: 'Զեղչ', subtitle: '', badge: '', bgColor: '', image: '', category: 'deals' }, categories, true),
    { tab: 'deals' },
  )
  assert.equal(
    resolveHeroSlideLabel({ id: 's9', title: '', subtitle: '', badge: '', bgColor: '', image: '', category: 'deals' }, categories),
    'Զեղչեր և ակցիաներ',
  )
})

test('PM-06: filterPublishedCategories strips empty categories and nested empty subcategories', () => {
  const categories = [
    {
      slug: 'tntesakan',
      name: 'Տնտեսական',
      itemCount: 46,
      subcategories: [
        {
          slug: 'spasqi-hamar',
          name: 'Սպասքի համար',
          itemCount: 11,
          subcategories: [
            { slug: 'spoung', name: 'Սպունգ', itemCount: 5 },
            { slug: 'empty-leaf', name: 'Դատարկ', itemCount: 0 },
          ],
        },
        { slug: 'empty-sub', name: 'Դատարկ', itemCount: 0 },
      ],
    },
    { slug: 'snndamterq', name: 'Սննդամթերք', itemCount: 0, subcategories: [] },
  ]

  const filtered = filterPublishedCategories(categories)
  assert.equal(filtered.length, 1)
  assert.equal(filtered[0].slug, 'tntesakan')
  assert.equal(filtered[0].subcategories.length, 1)
  assert.equal(filtered[0].subcategories[0].subcategories.length, 1)
  assert.equal(filtered[0].subcategories[0].subcategories[0].slug, 'spoung')
})

test('PM-06: buildAboutPageData sanitizes saved legacy 2,500+ food metric and uses published catalog showcase', () => {
  const about = {
    title: 'PlusMinus.am',
    description: 'Նկարագրություն',
    content: {
      metrics: [
        {
          eyebrow: 'ՏԵՍԱԿԱՆԻ',
          value: '2,500',
          suffix: '+',
          description: 'Ամենօրյա թարմ մթերքներ՝ կաթնամթերքից ու մսամթերքից մինչև օրգանական միրգ և բանջարեղեն։',
        },
        {
          eyebrow: 'ԱՆՎՃԱՐ ԱՌԱՔՈՒՄ',
          value: '10,000',
          suffix: ' ֏',
          description: '10,000 ֏-ից անվճար։',
        },
      ],
    },
  }
  const contact = {
    companyName: 'Plus-Minus',
    phone: '+37410500888',
    email: 'info@plusminus.am',
    address: 'Արթիկ',
    defaultDeliveryDistrict: 'Ք․ Արթիկ',
    freeDeliveryThreshold: 10000,
    deliveryFee: 800,
    deliveryDuration: '35-50 րոպե',
    workingHours: { daily: '09:00-23:00' },
  }
  const categories = [
    {
      slug: 'tntesakan',
      name: 'Տնտեսական',
      itemCount: 46,
      files: [{ id: 1, name: 'cat-img', ext: 'webp', name_used: 'category_img', sort: 0 }],
      subcategories: [
        {
          slug: 'spasqi-hamar',
          name: 'Սպասքի համար',
          itemCount: 11,
          files: [{ id: 2, name: 'sub-img', ext: 'webp', name_used: 'subcategory_img', sort: 0 }],
        },
      ],
    },
  ]

  const data = buildAboutPageData(about, contact, categories)
  assert.equal(data.metrics[0].value, '35-50 րոպե')
  assert.equal(data.metrics.some((m) => m.value.includes('2,500')), false)
  assert.equal(data.showcaseCards.length, 2)
  assert.equal(data.showcaseCards[0].label, 'Տնտեսական')
  assert.equal(data.showcaseCards[1].label, 'Սպասքի համար')
  assert.equal(
    data.showcaseCards.some((c) => /հացաբուլկեղեն|միրգ|բնական մթերք/.test(c.label)),
    false,
  )
})

test('PM-07: shopStore hydrate() is idempotent and preserves in-memory cart state', async () => {
  const store = new Map()
  const prevWindow = globalThis.window
  const prevLocalStorage = globalThis.localStorage
  const origNavigatorDesc =
    typeof navigator !== 'undefined' ? Object.getOwnPropertyDescriptor(navigator, 'onLine') : null
  globalThis.window = { location: { href: 'http://localhost/' } }
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)) },
    removeItem: (k) => { store.delete(k) },
  }
  if (typeof navigator !== 'undefined') {
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true })
  }

  try {
    const { shopStore } = await import('../src/store/shopStore.ts')
    shopStore.hydrate()
    assert.equal(shopStore.getSnapshot().hydrated, true)

    const sampleProduct = {
      id: 'pm-9zr7l19',
      slug: 'egoo',
      name: 'Egoo',
      category: 'tntesakan',
      categoryLabel: 'Տնտեսական',
      price: 680,
      unit: '500 մլ',
      producer: 'Plus-Minus',
      stock: 89,
      image: '/img.webp',
      gallery: ['/img.webp'],
      description: '',
      specs: {},
      packOptions: [],
      tags: [],
      variants: [{ id: 'v-lemon', label: 'Կիտրոն', color: '#C1AF6E', stock: 44, image: '/lemon.webp' }],
    }

    shopStore.actions.addToCart(sampleProduct, 1, '500 մլ', 'v-lemon')
    assert.equal(shopStore.getSnapshot().totals.cartCount, 1)

    // Mutate underlying storage to simulate stale state before a redundant hydrate() call
    store.set('pm_cart', '[]')
    shopStore.hydrate()
    assert.equal(shopStore.getSnapshot().totals.cartCount, 1)
  } finally {
    if (typeof navigator !== 'undefined') {
      if (origNavigatorDesc) Object.defineProperty(navigator, 'onLine', origNavigatorDesc)
      else delete navigator.onLine
    }
    if (prevWindow === undefined) delete globalThis.window
    else globalThis.window = prevWindow
    if (prevLocalStorage === undefined) delete globalThis.localStorage
    else globalThis.localStorage = prevLocalStorage
  }
})
