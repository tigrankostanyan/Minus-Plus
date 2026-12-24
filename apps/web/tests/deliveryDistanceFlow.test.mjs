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
  __resetDeliverySelectionForTests,
  clearDeliveryAddress,
  editDeliveryAddressSearch,
  makeDeliveryQuoteKey,
  resolveEffectiveDeliveryQuote,
  setDeliveryAddressDetails,
  setDeliveryPoint,
  setDeliveryServerQuote,
  updateDeliveryPointAddress,
  getDeliverySelectionSeq,
} = await import('../src/store/deliveryLocationStore.ts')
const { composeOrderDeliveryAddress, isFreeDeliveryEligible } = await import(
  '../src/utils/deliveryDistance.ts'
)
const { buildDeliveryPageData } = await import(
  '../src/components/delivery/deliveryContent.ts'
)
const { buildAboutPageData } = await import('../src/components/about/aboutContent.ts')

const contact = {
  companyName: 'Plus-Minus',
  phone: '+37410500888',
  email: 'info@plusminus.am',
  address: 'Ազատության հրպ. 1, Ք․ Արթիկ',
  defaultDeliveryDistrict: 'Ք․ Արթիկ',
  deliveryDistricts: ['Ք․ Արթիկ'],
  freeDeliveryThreshold: 0,
  freeDeliveryMaxKm: null,
  maxDeliveryDistanceKm: 300,
  deliveryFee: 800,
  deliveryFeePerKm: 100,
  storeLat: 40.61572,
  storeLng: 43.96607,
  workingHours: { daily: '09:00-23:00', deliveryDuration: '35-50 րոպե' },
}

const makeQuoteFor = (lat, lng, overrides = {}) => ({
  key: makeDeliveryQuoteKey(lat, lng),
  storeKey: makeDeliveryQuoteKey(contact.storeLat, contact.storeLng),
  distanceKm: 105.6,
  feePerKm: 100,
  rawDeliveryFee: 10560,
  deliveryFee: 10560,
  isFree: false,
  freeDeliveryThreshold: 0,
  freeDeliveryMaxKm: null,
  maxDeliveryDistanceKm: 300,
  source: 'road',
  ...overrides,
})

test('PM-09: editing or clearing address invalidates location & quote while preserving apartment details', () => {
  __resetDeliverySelectionForTests()
  const seq1 = setDeliveryPoint(
    { lat: 40.618, lng: 43.968, mapsUrl: 'https://www.google.com/maps?q=40.618,43.968', resolvedAddress: 'Արթիկ, Բաղրամյան' },
    'Արթիկ, Բաղրամյան',
  )
  setDeliveryAddressDetails('շենք 5, մուտք 2, բն․ 14')
  const accepted = setDeliveryServerQuote(seq1, makeQuoteFor(40.618, 43.968, { distanceKm: 0.9, rawDeliveryFee: 90, deliveryFee: 90 }))
  assert.equal(accepted, true)

  // Editing address search invalidates old pin & quote
  const seq2 = editDeliveryAddressSearch('Գյումրի')
  assert.ok(seq2 > seq1)

  // Stale quote and reverse-geocode reply for seq1 are ignored
  assert.equal(setDeliveryServerQuote(seq1, makeQuoteFor(40.618, 43.968)), false)
  updateDeliveryPointAddress(seq1, { lat: 40.618, lng: 43.968 }, 'Հին հասցե')

  // Clear also bumps seq and wipes pin/quote
  const seq3 = clearDeliveryAddress()
  assert.ok(seq3 > seq2)
  assert.equal(seq3, getDeliverySelectionSeq())

  // Address details compose cleanly with newly confirmed map address
  assert.equal(
    composeOrderDeliveryAddress('Երևան, Աբովյան փողոց 10', 'շենք 5, մուտք 2, բն․ 14'),
    'Երևան, Աբովյան փողոց 10, շենք 5, մուտք 2, բն․ 14',
  )
  assert.equal(
    composeOrderDeliveryAddress('Երևան, Աբովյան փողոց 10', ''),
    'Երևան, Աբովյան փողոց 10',
  )
})

test('PM-10: resolveEffectiveDeliveryQuote never returns a local estimate and rejects mismatched store/point', () => {
  const loc = { lat: 40.1772, lng: 44.5035, mapsUrl: 'https://www.google.com/maps?q=40.1772,44.5035' }

  // Missing server quote -> null (never local Haversine guess)
  assert.equal(
    resolveEffectiveDeliveryQuote({ location: loc, serverQuote: null, contact, subtotal: 680 }),
    null,
  )

  // Mismatched point -> null
  assert.equal(
    resolveEffectiveDeliveryQuote({
      location: loc,
      serverQuote: makeQuoteFor(40.79, 43.84),
      contact,
      subtotal: 680,
    }),
    null,
  )

  // Mismatched store origin -> null
  assert.equal(
    resolveEffectiveDeliveryQuote({
      location: loc,
      serverQuote: makeQuoteFor(loc.lat, loc.lng, { storeKey: '40.00000,43.00000' }),
      contact,
      subtotal: 680,
    }),
    null,
  )

  // Exact match -> returns server quote
  const eff = resolveEffectiveDeliveryQuote({
    location: loc,
    serverQuote: makeQuoteFor(loc.lat, loc.lng),
    contact,
    subtotal: 10200,
  })
  assert.equal(eff?.distanceKm, 105.6)
  assert.equal(eff?.deliveryFee, 10560)
  assert.equal(eff?.isFree, false)
})

test('PM-11: free delivery cap, deliveryContent, and aboutContent align with per-km pricing', () => {
  assert.equal(
    isFreeDeliveryEligible({ subtotal: 10200, distanceKm: 105.6, freeThreshold: 0, freeMaxKm: null }),
    false,
  )
  assert.equal(
    isFreeDeliveryEligible({ subtotal: 10200, distanceKm: 105.6, freeThreshold: 10000, freeMaxKm: 5 }),
    false,
  )
  assert.equal(
    isFreeDeliveryEligible({ subtotal: 10200, distanceKm: 4.9, freeThreshold: 10000, freeMaxKm: 5 }),
    true,
  )

  const deliveryData = buildDeliveryPageData(contact, [])
  assert.equal(deliveryData.feePerKm, 100)
  assert.equal(deliveryData.maxDistanceKm, 300)
  assert.equal(deliveryData.freeThreshold, 0)
  assert.ok(deliveryData.serviceCards[0].desc.includes('100 ֏/կմ'))
  assert.equal(deliveryData.serviceCards[0].desc.includes('800 ֏'), false)
  assert.equal(deliveryData.serviceCards[0].desc.includes('անվճար'), false)

  const aboutData = buildAboutPageData(null, contact)
  assert.equal(aboutData.metrics[1]?.eyebrow, 'ԱՌԱՔՈՒՄ ԸՍՏ ԿՄ-Ի')
  assert.equal(aboutData.metrics[1]?.value, '100')
  assert.equal(aboutData.metrics[1]?.suffix, ' ֏/կմ')
})
