import { useEffect, useRef, useState } from 'react'

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string
          theme?: 'light' | 'dark' | 'auto'
          language?: string
          callback?: (token: string) => void
          'expired-callback'?: () => void
          'error-callback'?: () => void
        },
      ) => string
      reset: (widgetId?: string) => void
      remove: (widgetId?: string) => void
    }
  }
}

const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

let turnstileScriptPromise: Promise<void> | null = null

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (window.turnstile) return Promise.resolve()
  if (turnstileScriptPromise) return turnstileScriptPromise

  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${TURNSTILE_SCRIPT_SRC}"]`,
    )
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Turnstile script failed')), {
        once: true,
      })
      return
    }
    const script = document.createElement('script')
    script.src = TURNSTILE_SCRIPT_SRC
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      turnstileScriptPromise = null
      reject(new Error('Turnstile script failed'))
    }
    document.head.appendChild(script)
  })

  return turnstileScriptPromise
}

export interface TurnstileWidgetProps {
  siteKey: string
  resetKey?: number
  onToken: (token: string | null) => void
  onExpire?: () => void
  onError?: () => void
}

export function TurnstileWidget({
  siteKey,
  resetKey = 0,
  onToken,
  onExpire,
  onError,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  onTokenRef.current = onToken
  const onExpireRef = useRef(onExpire)
  onExpireRef.current = onExpire
  const onErrorRef = useRef(onError)
  onErrorRef.current = onError
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    if (!siteKey) return
    let cancelled = false
    setLoadFailed(false)

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return
        if (widgetIdRef.current) {
          window.turnstile.remove(widgetIdRef.current)
          widgetIdRef.current = null
        }
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'light',
          callback: (token: string) => onTokenRef.current(token),
          'expired-callback': () => {
            if (onExpireRef.current) onExpireRef.current()
            else onTokenRef.current(null)
          },
          'error-callback': () => {
            if (onErrorRef.current) onErrorRef.current()
            else onTokenRef.current(null)
          },
        })
      })
      .catch(() => {
        if (!cancelled) {
          setLoadFailed(true)
          if (onErrorRef.current) onErrorRef.current()
          else onTokenRef.current(null)
        }
      })

    return () => {
      cancelled = true
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current)
        } catch {
          // ignore cleanup errors
        }
        widgetIdRef.current = null
      }
    }
  }, [siteKey])

  useEffect(() => {
    if (resetKey > 0 && widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current)
      } catch {
        // ignore reset errors
      }
    }
  }, [resetKey])

  if (loadFailed) {
    return (
      <p className="rounded-[8px] bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-800">
        Անվտանգության ստուգումը չբեռնվեց։ Խնդրում ենք թարմացնել էջը։
      </p>
    )
  }

  return <div ref={containerRef} className="flex justify-center" />
}
