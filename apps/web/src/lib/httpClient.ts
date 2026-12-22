export const API_BASE = '/api/v1'
const CSRF_COOKIE_NAME = '_csrf'
// Server CSRF TTL is 60 min; proactively refresh if older than 50 min to avoid 403s
const CSRF_FRESH_WINDOW_MS = 50 * 60 * 1000

export function isFreshCsrfToken(token: string | null): token is string {
  if (!token) return false
  const parts = token.split('.')
  if (parts.length !== 3) return false
  const issuedAt = Number.parseInt(parts[1], 36)
  if (!Number.isFinite(issuedAt)) return false
  const ageMs = Date.now() - issuedAt
  return ageMs >= -60_000 && ageMs < CSRF_FRESH_WINDOW_MS
}

export function createTimeoutSignal(
  timeoutMs: number,
  externalSignal?: AbortSignal,
): { signal: AbortSignal; cleanup: () => void } {
  const anyFn = (AbortSignal as unknown as { any?: (signals: AbortSignal[]) => AbortSignal }).any
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    const timeoutSignal = AbortSignal.timeout(timeoutMs)
    if (!externalSignal) {
      return { signal: timeoutSignal, cleanup: () => {} }
    }
    if (typeof anyFn === 'function') {
      return { signal: anyFn([externalSignal, timeoutSignal]), cleanup: () => {} }
    }
  }

  const controller = new AbortController()
  const onExternalAbort = () => controller.abort(externalSignal?.reason)
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason)
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs)
  return {
    signal: controller.signal,
    cleanup: () => {
      globalThis.clearTimeout(timer)
      externalSignal?.removeEventListener('abort', onExternalAbort)
    },
  }
}

export function readCsrfCookie(): string | null {
  if (typeof document === 'undefined') return null
  const prefix = `${CSRF_COOKIE_NAME}=`
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length))
    }
  }
  return null
}

let inFlightCsrfPromise: Promise<string | null> | null = null

export async function fetchCsrfToken(timeoutMs = 8000): Promise<string | null> {
  if (inFlightCsrfPromise) return inFlightCsrfPromise
  inFlightCsrfPromise = (async () => {
    const { signal, cleanup } = createTimeoutSignal(timeoutMs)
    try {
      const res = await fetch(`${API_BASE}/user/csrf-token`, {
        method: 'GET',
        credentials: 'include',
        signal,
      })
      if (!res.ok) return null
      const data = (await res.json()) as { csrfToken?: string }
      return data.csrfToken || readCsrfCookie()
    } catch {
      return null
    } finally {
      cleanup()
      inFlightCsrfPromise = null
    }
  })()
  return inFlightCsrfPromise
}

export async function ensureCsrfToken(timeoutMs = 8000): Promise<string | null> {
  const existing = readCsrfCookie()
  if (isFreshCsrfToken(existing)) return existing
  return fetchCsrfToken(timeoutMs)
}
