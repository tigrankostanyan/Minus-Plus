import {
  API_BASE,
  createTimeoutSignal,
  ensureCsrfToken,
  fetchCsrfToken,
} from '~/lib/httpClient'
import { invalidateStorefrontCaches } from '~/services/productService'

export class AdminApiError extends Error {
  status: number
  code?: string
  retryAfter?: number

  constructor(message: string, status: number, code?: string, retryAfter?: number) {
    super(message)
    this.name = 'AdminApiError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
  }
}

let unauthorizedHandler: (() => void) | null = null

export function setAdminUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

// Set while the admin has locally logged out: stale in-flight/background requests are
// dropped as aborts so no "Authentication required" toast appears. The server still
// enforces authentication on every request; this only affects client-side error reporting.
let loggedOutLocally = false
const SESSION_PATHS = new Set([
  '/user/signIn',
  '/user/password-reset/request',
  '/user/password-reset/validate',
  '/user/password-reset/verify',
  '/user/password-reset/confirm',
  '/auth/mfa/challenge',
  '/user/me',
  '/user/session',
  '/user/logout',
  '/user/logout-all',
])

export function setAdminLoggedOut(value: boolean): void {
  loggedOutLocally = value
}

function loggedOutAbort(): DOMException {
  return new DOMException('Logged out', 'AbortError')
}

export async function request<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
    body?: unknown
    timeoutMs?: number
    signal?: AbortSignal
  } = {},
): Promise<T> {
  if (loggedOutLocally && !SESSION_PATHS.has(path)) throw loggedOutAbort()
  const method = options.method ?? 'GET'
  const isMutation = method !== 'GET'
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData

  const send = async (csrfToken: string | null) => {
    const headers: Record<string, string> = {}
    if (isMutation && csrfToken) {
      headers['X-CSRF-Token'] = csrfToken
    }
    let payloadBody: BodyInit | undefined
    if (options.body !== undefined) {
      if (isFormData) {
        payloadBody = options.body as FormData
      } else {
        headers['Content-Type'] = 'application/json'
        payloadBody = JSON.stringify(options.body)
      }
    }

    const timeoutMs = options.timeoutMs ?? (isFormData ? 60000 : 15000)
    const { signal: combinedSignal, cleanup } = createTimeoutSignal(timeoutMs, options.signal)
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        method,
        credentials: 'include',
        headers,
        body: payloadBody,
        signal: combinedSignal,
      })

      const data = (await res.json().catch(() => null)) as
        | (T & {
            message?: string
            code?: string
            error?: string
            csrfToken?: string
            retryAfter?: number
          })
        | null

      return { res, data }
    } finally {
      cleanup()
    }
  }

  let csrfToken = isMutation ? await ensureCsrfToken() : null
  let { res, data } = await send(csrfToken)

  if (
    isMutation &&
    res.status === 403 &&
    data?.code?.startsWith('CSRF')
  ) {
    csrfToken = data.csrfToken || (await fetchCsrfToken())
    if (csrfToken) {
      const retried = await send(csrfToken)
      res = retried.res
      data = retried.data
    }
  }

  if (!res.ok) {
    if (loggedOutLocally && res.status === 401 && !SESSION_PATHS.has(path)) {
      throw loggedOutAbort()
    }
    const errorCode = data?.code || data?.error
    const isPasswordCheckFailure =
      errorCode === 'INVALID_PASSWORD' ||
      errorCode === 'MFA_INVALID_PASSWORD' ||
      path === '/user/updateMyPassword' ||
      path === '/user/mfa/disable' ||
      path === '/user/mfa/recovery-codes' ||
      path === '/user/email-change/request'
    if (
      res.status === 401 &&
      !isPasswordCheckFailure &&
      !SESSION_PATHS.has(path)
    ) {
      unauthorizedHandler?.()
    }
    throw new AdminApiError(
      data?.message || `Հարցումը ձախողվեց (${res.status})`,
      res.status,
      errorCode,
      typeof data?.retryAfter === 'number' ? data.retryAfter : undefined,
    )
  }

  if (isMutation && res.ok) {
    invalidateStorefrontCaches()
  }

  return (data ?? ({} as T))
}
