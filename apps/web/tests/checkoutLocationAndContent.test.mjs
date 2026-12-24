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

const { checkoutLocationReducer, createInitialCheckoutLocationState } = await import(
  '../src/components/cart/checkout/useCheckoutLocation.ts'
)
const {
  isPlaceholderLabel,
  isPublishedPromoBanner,
  resolveHeroSlideLabel,
  resolveHeroSlideTarget,
  resolvePromoAccessibleLabel,
} = await import('../src/utils/promoTargets.ts')
const { buildAboutPageData } = await import('../src/components/about/aboutContent.ts')

test('PM-01: draft pick never mutates confirmed location, and late geocode reply is ignored', () => {
  const confirmed = {
    lat: 40.6175,
    lng: 43.965,
    mapsUrl: 'https://www.google.com/maps?q=40.6175,43.965',
    resolvedAddress: 'Արթիկ, Աբովյան 1',
  }
  let state = createInitialCheckoutLocationState(confirmed)

  // Start draft pick #1
  state = checkoutLocationReducer(state, {
    type: 'START_DRAFT',
    point: { lat: 40.618, lng: 43.966 },
    seq: 1,
  })
  assert.deepEqual(state.location, confirmed)
  assert.deepEqual(state.draftPoint, { lat: 40.618, lng: 43.966 })

  // Start draft pick #2 before #1 resolves
  state = checkoutLocationReducer(state, {
    type: 'START_DRAFT',
    point: { lat: 40.619, lng: 43.967 },
    seq: 2,
  })

  // Stale reply for seq 1 must be completely ignored
  state = checkoutLocationReducer(state, {
    type: 'SUGGESTION_RESOLVED',
    lat: 40.618,
    lng: 43.966,
    address: 'Հին փողոց',
    seq: 1,
  })
  assert.equal(state.suggestion, null)
  assert.deepEqual(state.location, confirmed)

  // Cancel draft preserves confirmed location
  state = checkoutLocationReducer(state, { type: 'CANCEL_DRAFT', seq: 3 })
  assert.equal(state.draftPoint, null)
  assert.deepEqual(state.location, confirmed)

  // Stale reply for seq 2 after cancel is ignored
  state = checkoutLocationReducer(state, {
    type: 'SUGGESTION_RESOLVED',
    lat: 40.619,
    lng: 43.967,
    address: 'Ուշացած պատասխան',
    seq: 2,
  })
  assert.equal(state.suggestion, null)
  assert.deepEqual(state.location, confirmed)
})

test('PM-01: confirm promotes draft, clear removes location, GPS denial keeps existing pin', () => {
  let state = createInitialCheckoutLocationState(null)
  state = checkoutLocationReducer(state, {
    type: 'START_DRAFT',
    point: { lat: 40.62, lng: 43.97 },
    seq: 1,
  })
  state = checkoutLocationReducer(state, {
    type: 'SUGGESTION_RESOLVED',
    lat: 40.62,
    lng: 43.97,
    address: 'Արթիկ, Շահումյան փողոց',
    seq: 1,
  })
  assert.equal(state.location, null)
  assert.equal(state.suggestion?.address, 'Արթիկ, Շահումյան փողոց')

  state = checkoutLocationReducer(state, {
    type: 'CONFIRM_POINT',
    location: {
      lat: 40.62,
      lng: 43.97,
      mapsUrl: 'https://www.google.com/maps?q=40.62,43.97',
    },
    seq: 2,
  })
  assert.equal(state.draftPoint, null)
  assert.equal(state.location?.lat, 40.62)
  assert.equal(state.location?.resolvedAddress, 'Արթիկ, Շահումյան փողոց')

  // GPS denial preserves confirmed location
  state = checkoutLocationReducer(state, { type: 'START_GPS', seq: 3 })
  state = checkoutLocationReducer(state, {
    type: 'GPS_ERROR',
    error: 'Մերժված է',
    seq: 3,
  })
  assert.equal(state.locationError, 'Մերժված է')
  assert.equal(state.location?.lat, 40.62)

  // Clear removes pin & suggestion cleanly
  state = checkoutLocationReducer(state, { type: 'CLEAR_LOCATION', seq: 4 })
  assert.equal(state.location, null)
  assert.equal(state.draftPoint, null)
  assert.equal(state.suggestion, null)
})

test('PM-05: promoTargets filters empty/placeholder promos and resolves Armenian labels', () => {
  const categories = [
    { slug: 'tntesakan', name: 'Տնտեսական', itemCount: 46, subcategories: [] },
    { slug: 'snndamterq', name: 'Սննդամթերք', itemCount: 0, subcategories: [] },
  ]

  assert.equal(isPlaceholderLabel('mmmm'), true)
  assert.equal(isPlaceholderLabel('tntesakan'), true)
  assert.equal(isPlaceholderLabel('snndamterq'), true)
  assert.equal(isPlaceholderLabel('Տնտեսական'), false)

  assert.equal(
    isPublishedPromoBanner({ id: '1', title: '', category: 'tntesakan', bgColor: '', image: '', isActive: true }, categories, false),
    true,
  )
  assert.equal(
    isPublishedPromoBanner({ id: '2', title: '', category: 'snndamterq', bgColor: '', image: '', isActive: true }, categories, false),
    false,
  )
  assert.equal(
    isPublishedPromoBanner({ id: '4', title: 'mmmm', category: 'fruits', bgColor: '', image: '', isActive: true }, categories, false),
    false,
  )
  assert.equal(
    isPublishedPromoBanner({ id: '5', title: '', category: 'dairy', bgColor: '', image: '', isActive: true }, categories, false),
    false,
  )
  assert.equal(
    isPublishedPromoBanner({ id: '6', title: '', category: 'deals', bgColor: '', image: '', isActive: true }, categories, false),
    false,
  )
  assert.equal(
    isPublishedPromoBanner({ id: '6', title: '', category: 'deals', bgColor: '', image: '', isActive: true }, categories, true),
    true,
  )

  assert.equal(
    resolvePromoAccessibleLabel({ id: '1', title: 'tntesakan', category: 'tntesakan', bgColor: '', image: '' }, categories),
    'Տնտեսական',
  )
  assert.equal(
    resolvePromoAccessibleLabel({ id: '2', title: '', category: 'deals', bgColor: '', image: '' }, categories),
    'Զեղչեր և ակցիաներ',
  )

  assert.deepEqual(
    resolveHeroSlideTarget({ id: 's1', title: 'Թարմ', subtitle: '', badge: '', bgColor: '', image: '', category: 'tntesakan' }, categories),
    { category: 'tntesakan' },
  )
  assert.equal(
    resolveHeroSlideTarget({ id: 's2', title: 'Սնունդ', subtitle: '', badge: '', bgColor: '', image: '', category: 'snndamterq' }, categories),
    undefined,
  )
  assert.equal(
    resolveHeroSlideLabel({ id: 's3', title: 'mmmm', subtitle: '', badge: '', bgColor: '', image: '', category: 'tntesakan' }, categories),
    'Տնտեսական',
  )
})

test('PM-06: aboutContent defaults contain no unverified 50% first-order discount or 2,500+ claim', () => {
  const data = buildAboutPageData(null, {
    companyName: 'Plus-Minus',
    phone: '+37410500888',
    email: 'info@plusminus.am',
    address: 'Արթիկ',
    defaultDeliveryDistrict: 'Ք․ Արթիկ',
    freeDeliveryThreshold: 10000,
    deliveryFee: 800,
    deliveryDuration: '35-50 րոպե',
    workingHours: { daily: '09:00-23:00' },
  })
  assert.equal(data.dealCardTitle, '')
  assert.equal(data.dealCardEyebrow, '')
  assert.equal(
    data.metrics.some((m) => m.value.includes('2,500')),
    false,
  )
  assert.equal(data.metrics[0]?.value, '35-50 րոպե')
  assert.equal(data.philosophyTitle, 'Ինչո՞ւ ընտրել մեզ')
  assert.equal(data.principles.length, 3)
  assert.equal(data.principles[2]?.title.includes('Click & Collect'), true)
  assert.equal(data.storyParagraphs[0]?.includes('օնլայն առևտրային հարթակ'), true)
  assert.equal(data.ctaBadge, 'Մեր նպատակը')
})
