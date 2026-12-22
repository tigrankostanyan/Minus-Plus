import { TurnstileWidget } from '~/components/cart/TurnstileWidget'
import { TURNSTILE_MISCONFIGURED_ERROR } from './types'

interface CheckoutTurnstileBlockProps {
  siteKey: string | null
  misconfigured: boolean
  resetKey: number
  hasError: boolean
  onToken: (token: string | null) => void
  onExpire: () => void
  onError: () => void
}

export function CheckoutTurnstileBlock({
  siteKey,
  misconfigured,
  resetKey,
  hasError,
  onToken,
  onExpire,
  onError,
}: CheckoutTurnstileBlockProps) {
  return (
    <>
      {siteKey && (
        <TurnstileWidget
          siteKey={siteKey}
          resetKey={resetKey}
          onToken={onToken}
          onExpire={onExpire}
          onError={onError}
        />
      )}

      {misconfigured && !hasError && (
        <p
          role="alert"
          className="rounded-[8px] bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-800"
        >
          {TURNSTILE_MISCONFIGURED_ERROR}
        </p>
      )}
    </>
  )
}
