import { useCallback, useEffect, useRef, useState } from 'react'
import { RefreshCw, WifiOff } from 'lucide-react'
import { useToastActions } from '~/context/ToastContext'
import { useBodyScrollLock } from '~/hooks/useBodyScrollLock'
import { shopStore } from '~/store/shopStore'

export function useNetworkStatus() {
  const { showToast } = useToastActions()
  const [isOnline, setIsOnline] = useState(true)
  const wasOfflineRef = useRef(false)

  const handleOnline = useCallback(() => {
    setIsOnline(true)
    if (wasOfflineRef.current) {
      wasOfflineRef.current = false
      showToast('Ինտերնետ կապը վերականգնվեց, կարող եք շարունակել գնումները', 'Կապը վերականգնված է')
      void shopStore.syncCartFromServer({ force: true })
    }
  }, [showToast])

  const handleOffline = useCallback(() => {
    wasOfflineRef.current = true
    setIsOnline(false)
  }, [])

  useEffect(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      wasOfflineRef.current = true
      setIsOnline(false)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [handleOnline, handleOffline])

  const checkConnection = useCallback(() => {
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      handleOnline()
      return true
    }
    wasOfflineRef.current = true
    setIsOnline(false)
    return false
  }, [handleOnline])

  return { isOnline, checkConnection }
}

interface OfflineGuardProps {
  isOnline: boolean
  onRetry: () => boolean
}

export function OfflineGuard({ isOnline, onRetry }: OfflineGuardProps) {
  const modalRef = useRef<HTMLDivElement>(null)
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null)

  useBodyScrollLock(!isOnline)

  useEffect(() => {
    if (isOnline) {
      setRetryFeedback(null)
      return
    }

    const blockOutsideEvent = (e: Event) => {
      if (modalRef.current?.contains(e.target as Node)) return
      e.preventDefault()
      e.stopPropagation()
    }

    const events = ['click', 'submit', 'pointerdown', 'keydown'] as const
    events.forEach((evt) => document.addEventListener(evt, blockOutsideEvent, true))

    return () => {
      events.forEach((evt) => document.removeEventListener(evt, blockOutsideEvent, true))
    }
  }, [isOnline])

  if (isOnline) return null

  const handleRetryClick = () => {
    const ok = onRetry()
    if (!ok) {
      setRetryFeedback('Կապը դեռ բացակայում է։ Ստուգեք Wi-Fi կամ բջջային ցանցը։')
    }
  }

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="offline-title"
      aria-describedby="offline-desc"
      data-lenis-prevent
      className="fixed inset-0 z-[100] flex items-center justify-center overscroll-none p-3 sm:p-4"
    >
      <div
        aria-hidden="true"
        className="fixed -inset-y-40 inset-x-0 touch-none bg-[#253D4E]/60 backdrop-blur-md"
      />
      <div
        ref={modalRef}
        className="soft-reveal relative z-10 w-full max-w-sm rounded-3xl border border-[#ECECEC] bg-white p-5 text-center shadow-2xl sm:p-7"
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
          <WifiOff className="h-8 w-8 animate-pulse" />
        </div>

        <h2
          id="offline-title"
          className="mt-4 text-lg font-extrabold text-[#253D4E] sm:text-xl"
        >
          Ինտերնետ կապը ընդհատված է
        </h2>

        <p
          id="offline-desc"
          className="mt-2 text-xs leading-relaxed text-[#4B5862] sm:text-sm"
        >
          Անվտանգության և տվյալների պահպանման համար բոլոր կոճակներն ու գործողությունները
          ժամանակավորապես արգելափակված են։ Հենց կապը վերականգնվի, կայքը ավտոմատ կշարունակի աշխատել։
        </p>

        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1 text-[11px] font-bold text-rose-600">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
          </span>
          <span>Սպասում է կապի վերականգնմանը...</span>
        </div>

        <button
          type="button"
          onClick={handleRetryClick}
          className="btn-primary mt-5 w-full py-3 text-xs sm:text-sm"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Ստուգել կապը</span>
        </button>

        {retryFeedback && (
          <p className="mt-2.5 text-xs font-semibold text-rose-500">{retryFeedback}</p>
        )}
      </div>
    </div>
  )
}
