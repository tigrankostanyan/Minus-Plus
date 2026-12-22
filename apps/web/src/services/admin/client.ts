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

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'AdminApiError'
    this.status = status
    this.code = code
  }
}

let unauthorizedHandler: (() => void) | null = null

export function setAdminUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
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
        | (T & { message?: string; code?: string; error?: string; csrfToken?: string })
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
      path !== '/user/signIn' &&
      path !== '/auth/mfa/challenge' &&
      path !== '/user/me' &&
      path !== '/user/session' &&
      path !== '/user/logout' &&
      path !== '/user/logout-all'
    ) {
      unauthorizedHandler?.()
    }
    throw new AdminApiError(
      data?.message || `Հարցումը ձախողվեց (${res.status})`,
      res.status,
      errorCode,
    )
  }

  if (isMutation && res.ok) {
    invalidateStorefrontCaches()
  }

  return (data ?? ({} as T))
}
