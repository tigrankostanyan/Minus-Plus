import { useEffect, useRef, useState } from 'react'

type CopyStatus = 'idle' | 'copied' | 'error'

function fallbackExecCommandCopy(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) return false
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.top = '-9999px'
  textarea.style.left = '-9999px'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  try {
    textarea.focus()
    textarea.select()
    textarea.setSelectionRange(0, text.length)
    return typeof document.execCommand === 'function' && document.execCommand('copy')
  } catch {
    return false
  } finally {
    document.body.removeChild(textarea)
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false
  if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fallback below when Clipboard API rejects (e.g. denied permission / insecure context).
    }
  }
  return fallbackExecCommandCopy(text)
}

interface CopyableArticleProps {
  value: string
}

export function CopyableArticle({ value }: CopyableArticleProps) {
  const trimmed = value.trim()
  const [status, setStatus] = useState<CopyStatus>('idle')
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setStatus('idle')
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [trimmed])

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [])

  if (!trimmed) return null

  const handleCopy = async () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    const ok = await copyTextToClipboard(trimmed)
    setStatus(ok ? 'copied' : 'error')
    timerRef.current = setTimeout(() => {
      setStatus('idle')
      timerRef.current = null
    }, 2400)
  }

  return (
    <div className="flex min-w-0 max-w-full flex-1 items-center gap-2">
      <button
        type="button"
        onClick={() => void handleCopy()}
        title={trimmed}
        aria-label={`Պատճենել արտիկուլը՝ ${trimmed}`}
        data-article={trimmed}
        className="group -ml-1.5 inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left text-xs text-[#66727D] transition-colors hover:bg-[#F3F8F5] hover:text-[#1E2F3B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E9F5A]/40"
      >
        <span className="shrink-0">Արտիկուլ՝</span>
        <span className="min-w-0 max-w-[12ch] truncate font-mono font-medium text-[#47525A] group-hover:text-[#1E2F3B]">
          {trimmed}
        </span>
        {status === 'copied' ? (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-[#0E9F5A]"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 text-[#8A949E] transition-colors group-hover:text-[#0E9F5A]"
          >
            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
          </svg>
        )}
      </button>

      <span
        role="status"
        aria-live="polite"
        className={`shrink-0 whitespace-nowrap text-[11px] font-semibold ${
          status === 'copied'
            ? 'text-[#0E9F5A]'
            : status === 'error'
              ? 'text-rose-600'
              : 'sr-only'
        }`}
      >
        {status === 'copied'
          ? 'Պատճենված է'
          : status === 'error'
            ? 'Չհաջողվեց պատճենել'
            : ''}
      </span>
    </div>
  )
}
