import test from 'node:test'
import assert from 'node:assert/strict'

import {
  IDEMPOTENCY_STORAGE_KEY,
  LEGACY_IDEMPOTENCY_STORAGE_KEY,
  generateIdempotencyKey,
  hashIdempotencyPayload,
  readPersistedIdempotency,
  writePersistedIdempotency,
} from '../src/utils/idempotency.ts'

function createMemoryStorage() {
  const map = new Map()
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null
    },
    setItem(k, v) {
      map.set(k, String(v))
    },
    removeItem(k) {
      map.delete(k)
    },
    dump() {
      return Object.fromEntries(map.entries())
    },
  }
}

test('SEC-05: sessionStorage persists only hashed digest + key with zero customer PII and purges legacy v1 key', async () => {
  const storage = createMemoryStorage()
  storage.setItem(
    LEGACY_IDEMPOTENCY_STORAGE_KEY,
    JSON.stringify({ signature: '{"customerName":"Արամ","phone":"091234567"}', key: 'old-key' }),
  )

  const payload = {
    customerName: 'Արամ Պետրոսյան',
    phone: '+374 91 234567',
    address: 'Արթիկ, Աբովյան փողոց 15',
    deliveryDistrict: 'Ք․ Արթիկ',
    payment: 'cash',
    notes: 'Մուտք 2',
    location: { lat: 40.618, lng: 43.978 },
    items: [{ productId: 'pm-1', selectedPack: '1 հատ', quantity: 2 }],
  }

  const digest = await hashIdempotencyPayload(payload)
  const key = generateIdempotencyKey()
  writePersistedIdempotency({ digest, key }, storage)

  // Legacy v1 key containing raw PII must be purged
  assert.equal(storage.getItem(LEGACY_IDEMPOTENCY_STORAGE_KEY), null)

  const rawStored = storage.getItem(IDEMPOTENCY_STORAGE_KEY)
  assert.ok(rawStored)
  assert.equal(rawStored.includes('Արամ'), false)
  assert.equal(rawStored.includes('234567'), false)
  assert.equal(rawStored.includes('Աբովյան'), false)
  assert.equal(rawStored.includes('40.618'), false)

  const parsed = readPersistedIdempotency(storage)
  assert.deepEqual(parsed, { digest, key })

  // Deterministic for identical payload, distinct for changed payload
  const sameDigest = await hashIdempotencyPayload({ ...payload })
  const diffDigest = await hashIdempotencyPayload({ ...payload, phone: '094000111' })
  assert.equal(sameDigest, digest)
  assert.notEqual(diffDigest, digest)

  // Clearing removes entry cleanly
  writePersistedIdempotency(null, storage)
  assert.equal(readPersistedIdempotency(storage), null)
})
