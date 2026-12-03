import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import {
  SEARCH_MAX_LENGTH,
  sanitizeSearchInput,
  validateSearchSubmit,
  type SearchValidationMode,
} from '~/utils/searchValidation'

interface UseSearchValidationOptions {
  mode?: SearchValidationMode
  maxLength?: number
  autoClearMs?: number
}

export function useSearchValidation(options?: UseSearchValidationOptions) {
  const mode = options?.mode ?? 'default'
  const maxLength = options?.maxLength ?? SEARCH_MAX_LENGTH
  const autoClearMs = options?.autoClearMs ?? 3200

  const [error, setError] = useState<string | null>(null)
  const [shakeKey, setShakeKey] = useState(0)
  const timerRef = useRef<number | null>(null)

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => clearTimer, [clearTimer])

  const showErrorWithTimeout = useCallback(
    (message: string, durationMs: number) => {
      clearTimer()
      setError(message)
      if (typeof window !== 'undefined' && durationMs > 0) {
        timerRef.current = window.setTimeout(() => {
          setError(null)
          timerRef.current = null
        }, durationMs)
      }
    },
    [clearTimer],
  )

  const clearError = useCallback(() => {
    clearTimer()
    setError(null)
  }, [clearTimer])

  const sanitizeChange = useCallback(
    (rawValue: string, onChange: (sanitized: string) => void) => {
      const result = sanitizeSearchInput(rawValue, { mode, maxLength })
      onChange(result.value)
      if (result.error) {
        showErrorWithTimeout(result.error, autoClearMs)
      } else {
        clearError()
      }
    },
    [mode, maxLength, autoClearMs, showErrorWithTimeout, clearError],
  )

  const sanitizeBlur = useCallback(
    (currentValue: string, onChange: (trimmed: string) => void) => {
      const trimmed = sanitizeSearchInput(currentValue, { mode, maxLength }).value.trim()
      if (trimmed !== currentValue) {
        onChange(trimmed)
      }
    },
    [mode, maxLength],
  )

  const validateSubmit = useCallback(
    (
      currentValue: string,
      inputRef?: RefObject<HTMLInputElement | null>,
    ): string | null => {
      const result = validateSearchSubmit(currentValue, { mode, maxLength })
      if (!result.ok) {
        showErrorWithTimeout(result.error, 4000)
        setShakeKey((k) => k + 1)
        inputRef?.current?.focus()
        return null
      }
      clearError()
      return result.value
    },
    [mode, maxLength, showErrorWithTimeout, clearError],
  )

  return {
    error,
    shakeKey,
    clearError,
    sanitizeChange,
    sanitizeBlur,
    validateSubmit,
  }
}
