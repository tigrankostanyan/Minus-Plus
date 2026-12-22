export const LEGACY_IDEMPOTENCY_STORAGE_KEY = 'pm_checkout_idempotency_v1'
export const IDEMPOTENCY_STORAGE_KEY = 'pm_checkout_idempotency_v2'

export interface PersistedIdempotencyEntry {
  digest: string
  key: string
}

export function generateIdempotencyKey(): string {
  const cryptoObj = globalThis.crypto
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID()
  }

  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(16)
    cryptoObj.getRandomValues(bytes)
    bytes[6] = (bytes[6] & 0x0f) | 0x40
    bytes[8] = (bytes[8] & 0x3f) | 0x80
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
  }

  const ts = Date.now().toString(16)
  const rand = () => Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0')
  return `${ts}-${rand()}-4${rand().slice(1, 4)}-8${rand().slice(1, 4)}-${rand()}${rand().slice(0, 4)}`
}

// Deterministic non-reversible fallback hash when crypto.subtle is unavailable
// (e.g., plain HTTP on local LAN). Produces a 128-bit hex digest with zero PII.
function fallbackHexDigest(input: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  let h3 = 0x9e3779b9
  let h4 = 0x85ebca6b
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
    h3 = Math.imul(h3 ^ ch, 2246822519)
    h4 = Math.imul(h4 ^ ch, 3266489917)
  }
  const mix = (a: number, b: number) =>
    Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  const p1 = (mix(h1, h2) >>> 0).toString(16).padStart(8, '0')
  const p2 = (mix(h2, h3) >>> 0).toString(16).padStart(8, '0')
  const p3 = (mix(h3, h4) >>> 0).toString(16).padStart(8, '0')
  const p4 = (mix(h4, h1) >>> 0).toString(16).padStart(8, '0')
  return `fb:${p1}${p2}${p3}${p4}`
}

/**
 * Computes a one-way digest of the checkout payload so sessionStorage only
 * stores a technical fingerprint + idempotency key and never raw customer PII.
 */
export async function hashIdempotencyPayload(payload: unknown): Promise<string> {
  const serialized = JSON.stringify(payload)
  const subtle = globalThis.crypto?.subtle
  if (subtle && typeof subtle.digest === 'function' && typeof TextEncoder !== 'undefined') {
    try {
      const bytes = new TextEncoder().encode(serialized)
      const buf = await subtle.digest('SHA-256', bytes)
      const hex = Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
      return `sha256:${hex}`
    } catch {
      // fall through to deterministic JS digest
    }
  }
  return fallbackHexDigest(serialized)
}

function resolveSessionStorage(storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null) {
  if (storage !== undefined) return storage
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export function readPersistedIdempotency(
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
): PersistedIdempotencyEntry | null {
  const store = resolveSessionStorage(storage)
  if (!store) return null
  try {
    // Purge legacy v1 entry that stored plaintext PII in sessionStorage.
    store.removeItem(LEGACY_IDEMPOTENCY_STORAGE_KEY)
    const raw = store.getItem(IDEMPOTENCY_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { digest?: unknown; key?: unknown }
    if (
      typeof parsed.digest === 'string' &&
      parsed.digest.length > 0 &&
      typeof parsed.key === 'string' &&
      parsed.key.length > 0
    ) {
      return { digest: parsed.digest, key: parsed.key }
    }
    return null
  } catch {
    return null
  }
}

export function writePersistedIdempotency(
  entry: PersistedIdempotencyEntry | null,
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
): void {
  const store = resolveSessionStorage(storage)
  if (!store) return
  try {
    store.removeItem(LEGACY_IDEMPOTENCY_STORAGE_KEY)
    if (!entry) {
      store.removeItem(IDEMPOTENCY_STORAGE_KEY)
    } else {
      store.setItem(
        IDEMPOTENCY_STORAGE_KEY,
        JSON.stringify({ digest: entry.digest, key: entry.key }),
      )
    }
  } catch {
    // ignore storage quota errors
  }
}
