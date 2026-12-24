import { useEffect, useState } from 'react'
import { useToastActions } from '~/context/ToastContext'
import { AdminApiError, requestPasswordReset } from '~/services/adminApi'

export function useForgotPassword() {
  const { pushToast } = useToastActions()
  const [resetBusy, setResetBusy] = useState(false)
  const [resetCooldown, setResetCooldown] = useState(0)

  useEffect(() => {
    if (resetCooldown <= 0) return
    const timer = window.setInterval(() => {
      setResetCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resetCooldown])

  const sendResetEmail = async (rawEmail: string) => {
    if (resetBusy || resetCooldown > 0) return false
    const cleanEmail = rawEmail.trim().toLowerCase()
    if (!cleanEmail) {
      pushToast({
        title: 'Սխալ',
        subtitle: 'Մուտքագրեք ադմինիստրատորի էլ․ հասցեն',
        type: 'error',
      })
      return false
    }

    setResetBusy(true)
    try {
      const res = await requestPasswordReset(cleanEmail)
      setResetCooldown(res.cooldownSeconds || 60)
      pushToast({
        title: 'Գաղտնաբառի վերականգնում',
        subtitle: res.message || 'Վերականգնման հղումն ուղարկվել է էլ․ փոստին (10 րոպե)',
        type: 'success',
      })
      return true
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Չհաջողվեց ուղարկել վերականգնման հղումը'
      if (err instanceof AdminApiError && err.retryAfter) {
        setResetCooldown(Math.min(err.retryAfter, 120))
      }
      pushToast({
        title: 'Սխալ',
        subtitle: msg,
        type: 'error',
      })
      return false
    } finally {
      setResetBusy(false)
    }
  }

  return {
    resetBusy,
    resetCooldown,
    setResetCooldown,
    sendResetEmail,
  }
}
