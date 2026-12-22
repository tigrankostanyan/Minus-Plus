import type { ApiGetResult } from './types'

function getApiBase(): string {
  if (typeof window === 'undefined') {
    const target = process.env.API_PROXY_TARGET || 'http://127.0.0.1:3300'
    return `${target.replace(/\/+$/, '')}/api/v1`
  }
  return '/api/v1'
}

function createRequestSignal(
  externalSignal?: AbortSignal,
  timeoutMs = 5000,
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
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer)
      externalSignal?.removeEventListener('abort', onExternalAbort)
    },
  }
}

function getInternalSsrHeaders(): Record<string, string> | undefined {
  if (typeof window !== 'undefined') return undefined
  const headers: Record<string, string> = {
    'User-Agent': 'PlusMinus-Web-SSR/1.0',
  }
  const secret = process.env.INTERNAL_SSR_SECRET?.trim()
  if (secret) {
    headers['X-Internal-SSR-Secret'] = secret
  }
  return headers
}

export async function apiGetResult<T>(
  path: string,
  signal?: AbortSignal,
  timeoutMs = 8000,
): Promise<ApiGetResult<T>> {
  const { signal: combinedSignal, cleanup } = createRequestSignal(signal, timeoutMs)
  try {
    const response = await fetch(`${getApiBase()}${path}`, {
      headers: getInternalSsrHeaders(),
      signal: combinedSignal,
    })
    if (!response.ok) {
      return { ok: false, status: response.status, aborted: false }
    }
    return { ok: true, data: (await response.json()) as T }
  } catch (err) {
    const aborted =
      Boolean(signal?.aborted) ||
      (err instanceof DOMException && err.name === 'AbortError' && Boolean(signal?.aborted))
    return { ok: false, status: null, aborted }
  } finally {
    cleanup()
  }
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T | null> {
  const res = await apiGetResult<T>(path, signal)
  return res.ok ? res.data : null
}
