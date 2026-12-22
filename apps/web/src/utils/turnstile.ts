export interface TurnstileCheckoutConfig {
  required: boolean
  siteKey: string | null
  misconfigured: boolean
}

export function resolveTurnstileCheckoutConfig({
  turnstileEnabled,
  turnstileSiteKey,
  envSiteKey,
}: {
  turnstileEnabled?: boolean | null
  turnstileSiteKey?: string | null
  envSiteKey?: string | null
}): TurnstileCheckoutConfig {
  const normalizedServerKey =
    typeof turnstileSiteKey === 'string' ? turnstileSiteKey.trim() || null : null
  const normalizedEnvKey = typeof envSiteKey === 'string' ? envSiteKey.trim() || null : null

  if (turnstileEnabled === false) {
    return { required: false, siteKey: null, misconfigured: false }
  }

  if (turnstileEnabled === true) {
    const siteKey = normalizedServerKey || normalizedEnvKey
    return {
      required: true,
      siteKey,
      misconfigured: !siteKey,
    }
  }

  return {
    required: Boolean(normalizedEnvKey),
    siteKey: normalizedEnvKey,
    misconfigured: false,
  }
}

export type TurnstileStatus = 'idle' | 'verified' | 'expired' | 'error'

export interface TurnstileState {
  token: string | null
  status: TurnstileStatus
  resetKey: number
}

export type TurnstileAction =
  | { type: 'ENTER_CONFIRM' }
  | { type: 'LEAVE_CONFIRM' }
  | { type: 'TOKEN_RECEIVED'; token: string }
  | { type: 'TOKEN_EXPIRED' }
  | { type: 'WIDGET_ERROR' }
  | { type: 'SUBMIT_FAILED' }

export const INITIAL_TURNSTILE_STATE: TurnstileState = {
  token: null,
  status: 'idle',
  resetKey: 0,
}

export function turnstileReducer(state: TurnstileState, action: TurnstileAction): TurnstileState {
  switch (action.type) {
    case 'ENTER_CONFIRM':
    case 'LEAVE_CONFIRM':
      return { token: null, status: 'idle', resetKey: state.resetKey }
    case 'TOKEN_RECEIVED':
      return { token: action.token, status: 'verified', resetKey: state.resetKey }
    case 'TOKEN_EXPIRED':
      return { token: null, status: 'expired', resetKey: state.resetKey + 1 }
    case 'WIDGET_ERROR':
      return { token: null, status: 'error', resetKey: state.resetKey }
    case 'SUBMIT_FAILED':
      return { token: null, status: 'idle', resetKey: state.resetKey + 1 }
    default:
      return state
  }
}
