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
import {
  INITIAL_TURNSTILE_STATE,
  resolveTurnstileCheckoutConfig,
  turnstileReducer,
} from '../src/utils/turnstile.ts'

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

test('BUG-06: resolveTurnstileCheckoutConfig syncs backend and env settings safely', () => {
  // Explicitly disabled by backend overrides stale build-time VITE_TURNSTILE_SITE_KEY
  assert.deepEqual(
    resolveTurnstileCheckoutConfig({
      turnstileEnabled: false,
      turnstileSiteKey: 'stale-key',
      envSiteKey: 'env-key',
    }),
    { required: false, siteKey: null, misconfigured: false },
  )

  // Enabled by backend with server site key
  assert.deepEqual(
    resolveTurnstileCheckoutConfig({
      turnstileEnabled: true,
      turnstileSiteKey: 'server-key',
      envSiteKey: 'env-key',
    }),
    { required: true, siteKey: 'server-key', misconfigured: false },
  )

  // Enabled by backend without server site key falls back to env site key
  assert.deepEqual(
    resolveTurnstileCheckoutConfig({
      turnstileEnabled: true,
      turnstileSiteKey: null,
      envSiteKey: 'env-key',
    }),
    { required: true, siteKey: 'env-key', misconfigured: false },
  )

  // Enabled by backend with no site key anywhere flags misconfigured
  assert.deepEqual(
    resolveTurnstileCheckoutConfig({
      turnstileEnabled: true,
      turnstileSiteKey: null,
      envSiteKey: '',
    }),
    { required: true, siteKey: null, misconfigured: true },
  )

  // Unknown backend status falls back to env site key
  assert.deepEqual(
    resolveTurnstileCheckoutConfig({
      turnstileEnabled: null,
      turnstileSiteKey: null,
      envSiteKey: 'env-key',
    }),
    { required: true, siteKey: 'env-key', misconfigured: false },
  )
  assert.deepEqual(
    resolveTurnstileCheckoutConfig({
      turnstileEnabled: null,
      turnstileSiteKey: null,
      envSiteKey: '',
    }),
    { required: false, siteKey: null, misconfigured: false },
  )
})

test('BUG-06: turnstileReducer handles step changes, token expiry, widget errors, and retry resets', () => {
  let state = turnstileReducer(INITIAL_TURNSTILE_STATE, { type: 'ENTER_CONFIRM' })
  assert.deepEqual(state, { token: null, status: 'idle', resetKey: 0 })

  state = turnstileReducer(state, { type: 'TOKEN_RECEIVED', token: 'tok-1' })
  assert.deepEqual(state, { token: 'tok-1', status: 'verified', resetKey: 0 })

  // Token expires: clears token, marks expired, triggers widget reset
  state = turnstileReducer(state, { type: 'TOKEN_EXPIRED' })
  assert.deepEqual(state, { token: null, status: 'expired', resetKey: 1 })

  // Re-verified with fresh token
  state = turnstileReducer(state, { type: 'TOKEN_RECEIVED', token: 'tok-2' })
  assert.deepEqual(state, { token: 'tok-2', status: 'verified', resetKey: 1 })

  // Submit fails (network or server rejection): clears single-use token and resets widget
  state = turnstileReducer(state, { type: 'SUBMIT_FAILED' })
  assert.deepEqual(state, { token: null, status: 'idle', resetKey: 2 })

  // Widget error clears token
  state = turnstileReducer(
    turnstileReducer(state, { type: 'TOKEN_RECEIVED', token: 'tok-3' }),
    { type: 'WIDGET_ERROR' },
  )
  assert.deepEqual(state, { token: null, status: 'error', resetKey: 2 })

  // Leaving confirm clears token and resets status to idle
  state = turnstileReducer(
    turnstileReducer(state, { type: 'TOKEN_RECEIVED', token: 'tok-4' }),
    { type: 'LEAVE_CONFIRM' },
  )
  assert.deepEqual(state, { token: null, status: 'idle', resetKey: 2 })
})
