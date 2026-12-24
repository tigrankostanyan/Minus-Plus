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
  OTHER_DISTRICT_VALUE,
  evaluateDeliveryQuote,
  evaluateDeliveryZoneLookup,
  formatOrderFullAddress,
  matchServedZone,
  mergeMapSuggestionWithManualAddress,
  stripRedundantDistrictPrefix,
} = await import('../src/utils/deliveryZones.ts')

const contact = {
  email: 'info@plusminus.am',
  address: 'Ք․ Արթիկ',
  phone: '+37491000000',
  companyName: 'Plus-Minus',
  freeDeliveryThreshold: 10000,
  deliveryFee: 800,
  defaultDeliveryDistrict: 'Ք․ Արթիկ',
  deliveryDistricts: ['Ք․ Արթիկ', 'Հառիճ', 'Նահապետավան'],
  deliveryDuration: '35-50 րոպե',
}

test('PM-08: delivery lookup matches Artik and Harich, marks Yerevan/unknown/1-char as individual or null', () => {
  const artik = evaluateDeliveryZoneLookup(contact, 'Արթիկ')
  assert.equal(artik?.status, 'standard')
  assert.equal(artik?.zone, 'Ք․ Արթիկ')
  assert.equal(artik?.deliveryFee, 800)

  const harich = evaluateDeliveryZoneLookup(contact, 'գ. Հառիճ')
  assert.equal(harich?.status, 'standard')
  assert.equal(harich?.zone, 'Հառիճ')

  assert.equal(evaluateDeliveryZoneLookup(contact, 'Երևան')?.status, 'individual')
  assert.equal(evaluateDeliveryZoneLookup(contact, 'Անհայտ գյուղ')?.status, 'individual')
  assert.equal(matchServedZone('ա', contact.deliveryDistricts), null)
  assert.equal(matchServedZone('Երևան, Արթիկի փողոց 5', contact.deliveryDistricts), null)
})

test('PM-08: exact repro blocks Yerevan address even while Artik is selected', () => {
  const quote = evaluateDeliveryQuote({
    contact,
    subtotal: 680,
    selectedDistrict: 'Ք․ Արթիկ',
    address: 'Երևան, QA փորձնական հասցե, բն. 42',
  })
  assert.equal(quote.status, 'individual')
  assert.equal(quote.reason, 'outside_address')
  assert.equal(quote.requestedZone, 'Երևան')
  assert.equal(quote.deliveryFee, null)
  assert.equal(quote.total, null)
  assert.equal(quote.canCheckout, false)
})

test('PM-08: city switching in an open form recalculates quote cleanly', () => {
  const q1 = evaluateDeliveryQuote({
    contact,
    subtotal: 680,
    selectedDistrict: 'Ք․ Արթիկ',
    address: 'Աբովյան փող․ 12, բն․ 5',
  })
  assert.equal(q1.status, 'standard')
  assert.equal(q1.zone, 'Ք․ Արթիկ')
  assert.equal(q1.total, 1480)
  assert.equal(q1.canCheckout, true)

  const q2 = evaluateDeliveryQuote({
    contact,
    subtotal: 680,
    selectedDistrict: 'Հառիճ',
    address: '1-ին փողոց 7',
  })
  assert.equal(q2.status, 'standard')
  assert.equal(q2.zone, 'Հառիճ')
  assert.equal(q2.total, 1480)

  const q3 = evaluateDeliveryQuote({
    contact,
    subtotal: 680,
    selectedDistrict: OTHER_DISTRICT_VALUE,
    customDistrict: 'Երևան',
    address: 'Աբովյան փող․ 10',
  })
  assert.equal(q3.status, 'individual')
  assert.equal(q3.canCheckout, false)

  const q4 = evaluateDeliveryQuote({
    contact,
    subtotal: 680,
    selectedDistrict: 'Ք․ Արթիկ',
    address: 'Աբովյան փող․ 12, բն․ 5',
  })
  assert.equal(q4.status, 'standard')
  assert.equal(q4.zone, 'Ք․ Արթիկ')
  assert.equal(q4.canCheckout, true)
})

test('PM-08: free delivery thresholds at 9,999 / 10,000 / 10,001 ֏', () => {
  const below = evaluateDeliveryQuote({
    contact,
    subtotal: 9999,
    selectedDistrict: 'Ք․ Արթիկ',
    address: 'Աբովյան փող․ 12',
  })
  assert.equal(below.status, 'standard')
  assert.equal(below.deliveryFee, 800)
  assert.equal(below.total, 10799)

  const exact = evaluateDeliveryQuote({
    contact,
    subtotal: 10000,
    selectedDistrict: 'Ք․ Արթիկ',
    address: 'Աբովյան փող․ 12',
  })
  assert.equal(exact.status, 'standard')
  assert.equal(exact.deliveryFee, 0)
  assert.equal(exact.total, 10000)

  const above = evaluateDeliveryQuote({
    contact,
    subtotal: 10001,
    selectedDistrict: 'Ք․ Արթիկ',
    address: 'Աբովյան փող․ 12',
  })
  assert.equal(above.status, 'standard')
  assert.equal(above.deliveryFee, 0)
  assert.equal(above.total, 10001)
})

test('PM-08: map reconciliation preserves manual apt/entrance details and catches out-of-zone or cross-zone pins', () => {
  const merged = mergeMapSuggestionWithManualAddress(
    'Արթիկ, Հին փողոց 1, բն. 42, մուտք 2',
    'Արթիկ, Աբովյան փողոց, 12',
    'Ք․ Արթիկ',
  )
  assert.equal(merged, 'Աբովյան փողոց, 12, բն. 42, մուտք 2')

  const outsidePin = evaluateDeliveryQuote({
    contact,
    subtotal: 680,
    selectedDistrict: 'Ք․ Արթիկ',
    address: 'Աբովյան փող․ 12, բն․ 5',
    location: {
      lat: 40.1772,
      lng: 44.5035,
      mapsUrl: 'https://www.google.com/maps?q=40.1772,44.5035',
      resolvedAddress: 'Երևան, Տերյան փողոց, 10',
    },
  })
  assert.equal(outsidePin.status, 'individual')
  assert.equal(outsidePin.reason, 'outside_map_location')

  const crossZonePin = evaluateDeliveryQuote({
    contact,
    subtotal: 680,
    selectedDistrict: 'Ք․ Արթիկ',
    address: 'Աբովյան փող․ 12, բն․ 5',
    location: {
      lat: 40.61,
      lng: 43.99,
      mapsUrl: 'https://www.google.com/maps?q=40.61,43.99',
      resolvedAddress: 'Հառիճ, 1-ին փողոց, 4',
    },
  })
  assert.equal(crossZonePin.status, 'standard')
  assert.equal(crossZonePin.zoneMismatch?.source, 'map')
  assert.equal(crossZonePin.zoneMismatch?.detectedZone, 'Հառիճ')
  assert.equal(crossZonePin.canCheckout, false)
})

test('PM-08: admin address formatting deduplicates repeated city prefix', () => {
  assert.equal(
    formatOrderFullAddress('Ք․ Արթիկ', 'Արթիկ, QA փորձնական հասցե, բն. 42'),
    'Ք․ Արթիկ, QA փորձնական հասցե, բն. 42',
  )
  assert.equal(
    stripRedundantDistrictPrefix('Ք․ Արթիկ, Աբովյան փող․ 12, բն․ 5', 'Ք․ Արթիկ'),
    'Աբովյան փող․ 12, բն․ 5',
  )
  assert.equal(
    stripRedundantDistrictPrefix('Արթիկի փողոց 12', 'Ք․ Արթիկ'),
    'Արթիկի փողոց 12',
  )
})
