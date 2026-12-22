import { useEffect, useState } from 'react'

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
])

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target.tagName === 'TEXTAREA') return true
  if (target.tagName === 'INPUT') {
    const type = (target as HTMLInputElement).type?.toLowerCase() || 'text'
    return !NON_TEXT_INPUT_TYPES.has(type)
  }
  return false
}

export function useMobileKeyboardOpen(): boolean {
  const [keyboardOpen, setKeyboardOpen] = useState(false)

  useEffect(() => {
    let blurTimer: number | null = null
    let viewportShrunk = false

    const clearBlurTimer = () => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer)
        blurTimer = null
      }
    }

    const handleFocusIn = (e: FocusEvent) => {
      if (!isEditableElement(e.target)) return
      clearBlurTimer()
      setKeyboardOpen(true)
    }

    const handleFocusOut = () => {
      clearBlurTimer()
      blurTimer = window.setTimeout(() => {
        blurTimer = null
        if (isEditableElement(document.activeElement)) return
        const vv = window.visualViewport
        if (vv && vv.scale <= 1.05 && window.innerHeight - vv.height > 150) {
          return
        }
        viewportShrunk = false
        setKeyboardOpen(false)
      }, 80)
    }

    const handleViewportResize = () => {
      const vv = window.visualViewport
      if (!vv || vv.scale > 1.05) return
      const heightDiff = window.innerHeight - vv.height
      if (heightDiff > 150) {
        viewportShrunk = true
        setKeyboardOpen(true)
      } else if (viewportShrunk && heightDiff < 120) {
        viewportShrunk = false
        setKeyboardOpen(false)
      }
    }

    const mobileQuery = window.matchMedia('(max-width: 575.98px)')
    let attached = false

    const attach = () => {
      if (attached) return
      attached = true
      document.addEventListener('focusin', handleFocusIn, true)
      document.addEventListener('focusout', handleFocusOut, true)
      window.visualViewport?.addEventListener('resize', handleViewportResize)
    }

    const detach = () => {
      if (!attached) return
      attached = false
      clearBlurTimer()
      document.removeEventListener('focusin', handleFocusIn, true)
      document.removeEventListener('focusout', handleFocusOut, true)
      window.visualViewport?.removeEventListener('resize', handleViewportResize)
      viewportShrunk = false
      setKeyboardOpen(false)
    }

    const handleMediaChange = () => {
      if (mobileQuery.matches) attach()
      else detach()
    }

    if (mobileQuery.matches) attach()
    mobileQuery.addEventListener('change', handleMediaChange)

    return () => {
      mobileQuery.removeEventListener('change', handleMediaChange)
      detach()
    }
  }, [])

  return keyboardOpen
}
