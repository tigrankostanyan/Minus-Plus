import test from 'node:test'
import assert from 'node:assert/strict'

import {
  calcDiscountPercent,
  filterCompatiblePackOptions,
  formatDescriptionForPack,
  formatDram,
  getDefaultPack,
  getPackPrice,
  parsePackMeasure,
} from '../src/utils/format.ts'
import { PRICE_FILTER_MIN } from '../src/constants/shop.ts'
import { getSafeMapsUrl, serializeJsonLd } from '../src/utils/safeHtml.ts'
import { IMAGE_WIDTHS, optimizeImageUrl } from '../src/utils/image.ts'
import {
  formatConfirmedOrderMessage,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  normalizeOrderStatus,
} from '../src/constants/orders.ts'
import { generateIdempotencyKey } from '../src/utils/idempotency.ts'

test('formatDram & calcDiscountPercent format AMD prices without floats', () => {
  assert.equal(formatDram(1250), '1,250\u00A0֏')
  assert.equal(calcDiscountPercent(800, 1000), 20)
  assert.equal(calcDiscountPercent(1000, 800), 0)
})

test('getPackPrice scales mass/volume packs deterministically to nearest 10 AMD', () => {
  assert.equal(getDefaultPack({ unit: '500 գ', packOptions: ['250 գ', '500 գ', '1 կգ'] }), '500 գ')
  assert.equal(getPackPrice(1000, '500 գ', ['250 գ', '500 գ', '1 կգ'], '1 կգ'), 2000)
  assert.equal(getPackPrice(1000, '500 գ', ['250 գ', '500 գ', '1 կգ'], '250 գ'), 500)
})

test('parsePackMeasure handles standard, multipack, and Armenian household units', () => {
  assert.deepEqual(parsePackMeasure('2 լ'), { value: 2000, unitGroup: 'vol' })
  assert.deepEqual(parsePackMeasure('30 գ'), { value: 30, unitGroup: 'mass' })
  assert.deepEqual(parsePackMeasure('6×500 մլ'), { value: 3000, unitGroup: 'vol' })
  assert.deepEqual(parsePackMeasure('30 հատ'), { value: 30, unitGroup: 'count' })
  assert.deepEqual(parsePackMeasure('4 գլան'), { value: 4, unitGroup: 'roll' })
  assert.deepEqual(parsePackMeasure('10 մ'), { value: 10, unitGroup: 'length' })
})

test('filterCompatiblePackOptions drops mismatched unit groups while preserving base unit', () => {
  assert.deepEqual(filterCompatiblePackOptions('2 լ', ['2 լ', '30 գ', '500 մլ']), ['2 լ', '500 մլ'])
  assert.deepEqual(filterCompatiblePackOptions('30 հատ', ['30 հատ', '500 մլ', '10 հատ']), [
    '30 հատ',
    '10 հատ',
  ])
  assert.deepEqual(filterCompatiblePackOptions('500 մլ', ['30 գ']), ['500 մլ'])
})

test('formatDescriptionForPack updates base pack text without mutating HTML tags or nutrition units', () => {
  const desc = '<p>«Բորխես» Քունջութի ձեթ, 2 լ — բարձրորակ ապրանք (884 կկալ / 100 գ)</p>'
  assert.equal(
    formatDescriptionForPack(desc, '2 լ', '500 մլ'),
    '<p>«Բորխես» Քունջութի ձեթ, 500 մլ — բարձրորակ ապրանք (884 կկալ / 100 գ)</p>',
  )
  assert.equal(
    formatDescriptionForPack('100 գ — 120 կկալ / 100 գ', '100 գ', '250 գ'),
    '250 գ — 120 կկալ / 100 գ',
  )
})

test('PRICE_FILTER_MIN includes 260 and 300 AMD catalog products', () => {
  assert.ok(PRICE_FILTER_MIN <= 260)
})

test('getSafeMapsUrl blocks javascript:/untrusted hosts and permits Google Maps HTTPS', () => {
  assert.equal(getSafeMapsUrl('javascript:alert(1)', null, null), null)
  assert.equal(getSafeMapsUrl('https://evil.example.com/?q=1', null, null), null)
  assert.equal(
    getSafeMapsUrl('https://maps.google.com/?q=40.618,43.949', 40.618, 43.949),
    'https://maps.google.com/?q=40.618,43.949',
  )
  assert.equal(getSafeMapsUrl('', 40.618, 43.949), 'https://www.google.com/maps?q=40.618,43.949')
})

test('serializeJsonLd escapes HTML-breaking characters', () => {
  const out = serializeJsonLd({ name: '</script><script>alert(1)</script>' })
  assert.equal(out.includes('</script>'), false)
  assert.equal(out.includes('\\u003c/script\\u003e'), true)
})

test('optimizeImageUrl maps large product/hero images to responsive variants', () => {
  assert.equal(
    optimizeImageUrl('/images/products/large/abc.webp', IMAGE_WIDTHS.thumb),
    '/images/products/thumb/abc.webp',
  )
  assert.equal(
    optimizeImageUrl('/images/products/large/abc.webp', IMAGE_WIDTHS.card),
    '/images/products/small/abc.webp',
  )
  assert.equal(
    optimizeImageUrl('/images/hero_slides/large/hero.webp', 640),
    '/images/hero_slides/small/hero.webp',
  )
  assert.equal(
    optimizeImageUrl('/images/hero_slides/large/hero.webp', IMAGE_WIDTHS.banner),
    '/images/hero_slides/large/hero.webp',
  )
  assert.equal(
    optimizeImageUrl('/images/products/large/abc.webp', IMAGE_WIDTHS.gallery),
    '/images/products/large/abc.webp',
  )
})

test('order helpers format confirmed Armenian message, labels, and legacy status mapping', () => {
  assert.equal(
    formatConfirmedOrderMessage('Արամ', '#PM-4829', '30-45 րոպե'),
    'Արամ ջան, Ձեր #PM-4829 պատվերը հաստատված է։ Առաքումը կլինի 30-45 րոպե-ի ընթացքում Ձեր նշված հասցեով։',
  )
  assert.equal(getOrderStatusLabel('PENDING_APPROVAL'), 'Սպասում է հաստատման')
  assert.equal(getOrderStatusLabel('CONFIRMED'), 'Հաստատված')
  assert.equal(getOrderStatusLabel('OUT_FOR_DELIVERY'), 'Ճանապարհին է')
  assert.equal(getOrderStatusLabel('DELIVERED'), 'Առաքված է')
  assert.equal(normalizeOrderStatus('Ընդունված է'), 'PENDING_APPROVAL')
  assert.equal(normalizeOrderStatus(undefined), 'PENDING_APPROVAL')
  assert.equal(normalizeOrderStatus(null), 'PENDING_APPROVAL')
  assert.equal(getOrderStatusLabel(undefined), 'Սպասում է հաստատման')
  assert.equal(getPaymentMethodLabel('cash'), 'Կանխիկ')
  assert.equal(getPaymentMethodLabel('card'), 'Քարտով')
  assert.equal(getPaymentMethodLabel(undefined), 'Կանխիկ')
  assert.equal(
    formatConfirmedOrderMessage(undefined, undefined, undefined),
    'Հարգելի հաճախորդ ջան, Ձեր # պատվերը հաստատված է։ Առաքումը կլինի -ի ընթացքում Ձեր նշված հասցեով։',
  )
  assert.equal(formatDram(undefined), '0\u00A0֏')
  assert.equal(formatDram(Number.NaN), '0\u00A0֏')
})

test('generateIdempotencyKey works with randomUUID and in non-secure HTTP contexts without randomUUID', () => {
  const k1 = generateIdempotencyKey()
  const k2 = generateIdempotencyKey()
  assert.ok(typeof k1 === 'string' && k1.length >= 16)
  assert.notEqual(k1, k2)

  const prevCrypto = globalThis.crypto
  const getRandomValues = (arr) => {
    for (let i = 0; i < arr.length; i++) arr[i] = (i * 17 + 5) & 0xff
    return arr
  }
  try {
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: { getRandomValues },
    })
    const httpKey = generateIdempotencyKey()
    assert.match(
      httpKey,
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    )

    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: undefined,
    })
    const fallback1 = generateIdempotencyKey()
    const fallback2 = generateIdempotencyKey()
    assert.ok(fallback1.length >= 20)
    assert.notEqual(fallback1, fallback2)
  } finally {
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: prevCrypto,
    })
  }
})
