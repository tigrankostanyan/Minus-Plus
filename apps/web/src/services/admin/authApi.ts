import { AdminApiError, request } from './client'
import type {
  AdminUser,
  EmailChangeRequestResponse,
  EmailChangeVerifyResponse,
  MfaEnrollResponse,
  MfaStatusResponse,
  MfaVerifyResponse,
  PasswordResetConfirmResponse,
  PasswordResetRequestResponse,
  PasswordResetValidateResponse,
  PasswordResetVerifyResponse,
  SignInResult,
} from './types'

export async function getMe(): Promise<AdminUser | null> {
  try {
    const res = await request<{ user?: AdminUser | null }>('/user/session')
    return res.user ?? null
  } catch (err) {
    if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
      return null
    }
    throw err
  }
}

export async function signIn(email: string, password: string): Promise<SignInResult> {
  const res = await request<{ status: string; user?: AdminUser; mfaToken?: string }>(
    '/user/signIn',
    {
      method: 'POST',
      body: { email, password },
    },
  )
  if (res.status === 'mfa_required' && res.mfaToken) {
    return { status: 'mfa_required', mfaToken: res.mfaToken }
  }
  if (!res.user) {
    throw new AdminApiError('Մուտքի տվյալները չեն հաստատվել', 401)
  }
  return { status: 'success', user: res.user }
}

export async function verifyMfaChallenge(payload: {
  mfaToken: string
  code?: string
  recoveryCode?: string
}): Promise<AdminUser> {
  const res = await request<{ user?: AdminUser }>('/auth/mfa/challenge', {
    method: 'POST',
    body: payload,
  })
  if (!res.user) {
    throw new AdminApiError('Երկփուլային հաստատումը ձախողվեց', 401)
  }
  return res.user
}

export async function logout(): Promise<void> {
  await request('/user/logout', { method: 'POST' })
}

export async function logoutAll(): Promise<void> {
  await request('/user/logout-all', { method: 'POST' })
}

export async function updateMyPassword(payload: {
  passwordCurrent: string
  password: string
  totpCode?: string
}): Promise<AdminUser> {
  const res = await request<{ user: AdminUser }>('/user/updateMyPassword', {
    method: 'PATCH',
    body: payload,
  })
  return res.user
}

export async function getMfaStatus(): Promise<MfaStatusResponse> {
  const res = await request<MfaStatusResponse>('/user/mfa/status')
  return {
    enabled: Boolean(res.enabled),
    enrolledAt: res.enrolledAt ?? null,
    recoveryCodesRemaining: res.recoveryCodesRemaining ?? 0,
  }
}

export async function enrollMfa(): Promise<MfaEnrollResponse> {
  return request<MfaEnrollResponse>('/user/mfa/enroll', {
    method: 'POST',
  })
}

export async function verifyMfaEnrollment(code: string): Promise<MfaVerifyResponse> {
  return request<MfaVerifyResponse>('/user/mfa/verify', {
    method: 'POST',
    body: { code },
  })
}

export async function disableMfa(payload: {
  password: string
  code: string
}): Promise<{ enabled: boolean }> {
  return request<{ enabled: boolean }>('/user/mfa/disable', {
    method: 'POST',
    body: payload,
  })
}

export async function regenerateMfaRecoveryCodes(payload: {
  password: string
  code: string
}): Promise<{ recoveryCodes: string[]; recoveryCodesRemaining: number }> {
  return request<{ recoveryCodes: string[]; recoveryCodesRemaining: number }>(
    '/user/mfa/recovery-codes',
    {
      method: 'POST',
      body: payload,
    },
  )
}

export async function requestEmailChange(payload: {
  passwordCurrent: string
  totpCode?: string
}): Promise<EmailChangeRequestResponse> {
  return request<EmailChangeRequestResponse>('/user/email-change/request', {
    method: 'POST',
    body: payload,
  })
}

export async function verifyEmailChangeCode(
  code: string,
): Promise<EmailChangeVerifyResponse> {
  return request<EmailChangeVerifyResponse>('/user/email-change/verify', {
    method: 'POST',
    body: { code },
  })
}

export async function confirmEmailChange(payload: {
  verificationToken: string
  newEmail: string
}): Promise<AdminUser> {
  const res = await request<{ user: AdminUser }>('/user/email-change/confirm', {
    method: 'POST',
    body: payload,
  })
  return res.user
}

export async function requestPasswordReset(
  email: string,
): Promise<PasswordResetRequestResponse> {
  return request<PasswordResetRequestResponse>('/user/password-reset/request', {
    method: 'POST',
    body: { email },
  })
}

export async function validatePasswordResetToken(
  token: string,
): Promise<PasswordResetValidateResponse> {
  return request<PasswordResetValidateResponse>('/user/password-reset/validate', {
    method: 'POST',
    body: { token },
  })
}

export async function verifyPasswordResetCode(payload: {
  token: string
  code: string
}): Promise<PasswordResetVerifyResponse> {
  return request<PasswordResetVerifyResponse>('/user/password-reset/verify', {
    method: 'POST',
    body: payload,
  })
}

export async function confirmPasswordReset(payload: {
  token: string
  password: string
  passwordConfirm: string
}): Promise<PasswordResetConfirmResponse> {
  return request<PasswordResetConfirmResponse>('/user/password-reset/confirm', {
    method: 'POST',
    body: payload,
  })
}
